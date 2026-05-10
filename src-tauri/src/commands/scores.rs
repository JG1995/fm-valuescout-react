use std::borrow::Cow;
use tauri::State;
use tauri::ipc::Response;

use crate::archetype_loader::MetricWeight;
use crate::arrow_ipc::serialize_ipc;
use crate::custom_metrics::compute_derived_metrics;
use crate::percentile::{compute_percentiles, filter_by_positions, DEFAULT_INVERT_COLUMNS};
use crate::result_builder::{build_result_batch, build_dual_result_batch};
use crate::state::AppState;

#[tauri::command]
pub fn get_role_scores(
    state: State<AppState>,
    positions: Vec<String>,
    archetype: String,
    phase: String,
    position_group: String,
    comparison_pool: String,
) -> Result<Response, String> {
    let guard = state
        .players
        .read()
        .map_err(|e| format!("State lock error: {e}"))?;
    let data = guard.as_ref().ok_or("No data imported")?;

    let custom_metrics = state
        .custom_metrics
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .clone();

    let archetype_def = state
        .archetypes
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .iter()
        .find(|a| {
            a.name == archetype && a.phase == phase && a.position_group == position_group
        })
        .cloned()
        .ok_or_else(|| {
            format!(
                "Archetype '{archetype}' ({phase}, {position_group}) not found in loaded archetypes"
            )
        })?;

    let filtered = filter_by_positions(&data.raw, &positions);

    let percentiles = match comparison_pool.as_str() {
        "all" => Cow::Borrowed(&data.percentiles_all),
        "position" if positions.len() == 1 => {
            let pos = &positions[0];
            let pct = data
                .percentiles_by_position
                .get(pos)
                .unwrap_or(&data.percentiles_all);
            Cow::Owned(compute_derived_metrics(pct, &custom_metrics)
                .map_err(|e| format!("Derived metrics: {e}"))?)
        }
        "position" => {
            let computed = compute_percentiles(&filtered, &filtered, DEFAULT_INVERT_COLUMNS);
            Cow::Owned(compute_derived_metrics(&computed, &custom_metrics)
                .map_err(|e| format!("Derived metrics: {e}"))?)
        }
        _ => Cow::Borrowed(&data.percentiles_all),
    };

    if !archetype_def.is_custom {
        data.archetype_scores
            .get(&(archetype.clone(), phase.clone(), position_group.clone()))
            .ok_or_else(|| {
                format!(
                    "No scores computed for archetype '{archetype}' ({phase}, {position_group})"
                )
            })?;
    }

    let result = build_result_batch(&filtered, &percentiles, &archetype_def.metrics)?;

    let ipc_bytes = serialize_ipc(&result).map_err(|e| e.to_string())?;
    Ok(Response::new(ipc_bytes))
}

#[tauri::command]
pub fn get_dual_role_scores(
    state: State<AppState>,
    positions: Vec<String>,
    comparison_pool: String,
    ip_archetype: Option<String>,
    ip_phase: Option<String>,
    ip_position_group: Option<String>,
    op_archetype: Option<String>,
    op_phase: Option<String>,
    op_position_group: Option<String>,
) -> Result<Response, String> {
    let guard = state
        .players
        .read()
        .map_err(|e| format!("State lock error: {e}"))?;
    let data = guard.as_ref().ok_or("No data imported")?;

    let custom_metrics = state
        .custom_metrics
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .clone();

    let filtered = filter_by_positions(&data.raw, &positions);

    let percentiles = match comparison_pool.as_str() {
        "all" => Cow::Borrowed(&data.percentiles_all),
        "position" if positions.len() == 1 => {
            let pos = &positions[0];
            let pct = data
                .percentiles_by_position
                .get(pos)
                .unwrap_or(&data.percentiles_all);
            Cow::Owned(compute_derived_metrics(pct, &custom_metrics)
                .map_err(|e| format!("Derived metrics: {e}"))?)
        }
        "position" => {
            let computed = compute_percentiles(&filtered, &filtered, DEFAULT_INVERT_COLUMNS);
            Cow::Owned(compute_derived_metrics(&computed, &custom_metrics)
                .map_err(|e| format!("Derived metrics: {e}"))?)
        }
        _ => Cow::Borrowed(&data.percentiles_all),
    };

    let arch_guard = state
        .archetypes
        .read()
        .map_err(|e| format!("State lock error: {e}"))?;

    let ip_metrics: Option<Vec<MetricWeight>> = match (&ip_archetype, &ip_phase, &ip_position_group)
    {
        (Some(name), Some(phase), Some(group)) => arch_guard
            .iter()
            .find(|a| a.name == *name && a.phase == *phase && a.position_group == *group)
            .map(|a| a.metrics.clone()),
        _ => None,
    };

    let op_metrics: Option<Vec<MetricWeight>> = match (&op_archetype, &op_phase, &op_position_group)
    {
        (Some(name), Some(phase), Some(group)) => arch_guard
            .iter()
            .find(|a| a.name == *name && a.phase == *phase && a.position_group == *group)
            .map(|a| a.metrics.clone()),
        _ => None,
    };

    drop(arch_guard);

    let result = build_dual_result_batch(
        &filtered,
        &percentiles,
        ip_metrics.as_deref(),
        op_metrics.as_deref(),
    )?;

    let ipc_bytes = serialize_ipc(&result).map_err(|e| e.to_string())?;
    Ok(Response::new(ipc_bytes))
}
