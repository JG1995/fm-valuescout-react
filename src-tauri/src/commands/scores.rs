use std::borrow::Cow;
use tauri::State;
use tauri::ipc::Response;

use crate::archetype::model::{ArchetypeProvenance, MetricWeight};
use crate::data::arrow::serialize_ipc;
use crate::metric::model::compute_derived_metrics;
use crate::analysis::percentile::{compute_percentiles, filter_by_positions, filter_by_all_positions, DEFAULT_INVERT_COLUMNS};
use crate::analysis::builder::{build_result_batch, build_dual_result_batch};
use crate::state::AppState;

#[tauri::command]
pub fn get_role_scores(
    state: State<AppState>,
    positions: Vec<String>,
    archetype: String,
    phase: String,
    comparison_pool: String,
    display_columns: Option<Vec<String>>,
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
            a.name == archetype && (a.phase == phase || a.phase == "Both")
        })
        .cloned()
        .ok_or_else(|| {
            format!(
                "Archetype '{archetype}' ({phase}) not found in loaded archetypes"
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

    if archetype_def.provenance != ArchetypeProvenance::User {
        data.archetype_scores
            .get(&(archetype.clone(), phase.clone()))
            .ok_or_else(|| {
                format!(
                    "No scores computed for archetype '{archetype}' ({phase})"
                )
            })?;
    }

    if let Some(ref cols) = display_columns {
        for col in cols {
            if percentiles.schema().index_of(col).is_err() {
                return Err(format!("Unknown metric: '{col}'"));
            }
        }
    }

    let result = build_result_batch(&filtered, &percentiles, &archetype_def.metrics, display_columns.as_deref())?;

    let ipc_bytes = serialize_ipc(&result).map_err(|e| e.to_string())?;
    Ok(Response::new(ipc_bytes))
}

#[tauri::command]
pub fn get_dual_role_scores(
    state: State<AppState>,
    positions: Vec<String>,
    comparison_pool: String,
    require_all_positions: bool,
    ip_archetype: Option<String>,
    ip_phase: Option<String>,
    op_archetype: Option<String>,
    op_phase: Option<String>,
    display_columns: Option<Vec<String>>,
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

    let filtered = if require_all_positions {
        filter_by_all_positions(&data.raw, &positions)
    } else {
        filter_by_positions(&data.raw, &positions)
    };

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

    if let Some(ref cols) = display_columns {
        for col in cols {
            if percentiles.schema().index_of(col).is_err() {
                return Err(format!("Unknown metric: '{col}'"));
            }
        }
    }

    let arch_guard = state
        .archetypes
        .read()
        .map_err(|e| format!("State lock error: {e}"))?;

    let ip_metrics: Option<Vec<MetricWeight>> = match (&ip_archetype, &ip_phase)
    {
        (Some(name), Some(phase)) => arch_guard
            .iter()
            .find(|a| a.name == *name && (a.phase == *phase || a.phase == "Both"))
            .map(|a| a.metrics.clone()),
        _ => None,
    };

    let op_metrics: Option<Vec<MetricWeight>> = match (&op_archetype, &op_phase)
    {
        (Some(name), Some(phase)) => arch_guard
            .iter()
            .find(|a| a.name == *name && (a.phase == *phase || a.phase == "Both"))
            .map(|a| a.metrics.clone()),
        _ => None,
    };

    drop(arch_guard);

    let result = build_dual_result_batch(
        &filtered,
        &percentiles,
        ip_metrics.as_deref(),
        op_metrics.as_deref(),
        display_columns.as_deref(),
    )?;

    let ipc_bytes = serialize_ipc(&result).map_err(|e| e.to_string())?;
    Ok(Response::new(ipc_bytes))
}
