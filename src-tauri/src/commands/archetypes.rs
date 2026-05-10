use tauri::State;

use crate::archetype_loader::{Archetype, MetricWeight};
use crate::custom_archetypes;
use crate::state::AppState;

/// Return the full list of loaded archetypes so the frontend can
/// populate the position-group and archetype dropdowns.
#[tauri::command]
pub fn get_archetypes(state: State<AppState>) -> Result<Vec<Archetype>, String> {
    state
        .archetypes
        .read()
        .map_err(|e| format!("State lock error: {e}"))
        .map(|g| g.clone())
}

/// Return all available metric column names for the custom-archetype builder UI.
/// Includes both built-in metrics and custom derived metrics.
#[tauri::command]
pub fn get_available_metrics(state: State<AppState>) -> Vec<String> {
    let cm_guard = state.custom_metrics.read().ok();
    let custom_names: Vec<String> = cm_guard
        .map(|g| g.iter().map(|cm| cm.name.clone()).collect())
        .unwrap_or_default();
    let mut metrics = builtin_metric_names();
    metrics.extend(custom_names);
    metrics.sort();
    metrics.dedup();
    metrics
}

pub(crate) fn builtin_metric_names() -> Vec<String> {
    let schema = crate::schema::player_schema();
    let skip: &[&str] = &[
        "uid", "name", "nation", "second_nation", "club", "division",
        "positions", "positions_list", "age", "height",
        "left_foot", "right_foot", "current_ability", "potential_ability",
        "transfer_value", "wage", "contract_expiry",
        "appearances_start", "appearances_sub", "minutes",
    ];
    schema
        .fields()
        .iter()
        .filter(|f| !skip.contains(&f.name().as_str()))
        .map(|f| f.name().to_string())
        .collect()
}

fn validate_metrics_exist(metrics: &[MetricWeight], state: &State<AppState>) -> Result<(), String> {
    let available = get_available_metrics(state.clone());
    for m in metrics {
        if !available.contains(&m.metric_name) {
            return Err(format!("Unknown metric: '{}'", m.metric_name));
        }
        if m.weight <= 0.0 {
            return Err(format!(
                "Metric '{}' weight must be positive, got {}",
                m.metric_name, m.weight
            ));
        }
    }
    Ok(())
}

/// Save a new custom archetype. Validates, persists to disk, and appends
/// to the in-memory list.
#[tauri::command]
pub fn save_custom_archetype(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    archetype: Archetype,
) -> Result<(), String> {
    if archetype.name.trim().is_empty() {
        return Err("Archetype name cannot be empty".to_string());
    }
    if archetype.metrics.is_empty() {
        return Err("Archetype must have at least one metric".to_string());
    }
    validate_metrics_exist(&archetype.metrics, &state)?;

    {
        let mut arch_guard = state
            .archetypes
            .write()
            .map_err(|e| format!("State lock error: {e}"))?;

        arch_guard.retain(|a| {
            !(a.is_custom
                && a.name == archetype.name
                && a.phase == archetype.phase
                && a.position_group == archetype.position_group)
        });
    }

    let mut archetype = archetype;
    archetype.is_custom = true;

    {
        let arch_guard = state
            .archetypes
            .read()
            .map_err(|e| format!("State lock error: {e}"))?;

        let customs: Vec<Archetype> = arch_guard
            .iter()
            .filter(|a| a.is_custom)
            .chain(std::iter::once(&archetype))
            .cloned()
            .collect();
        custom_archetypes::save_custom_archetypes(&app, &customs)?;
    }

    state
        .archetypes
        .write()
        .map_err(|e| format!("State lock error: {e}"))?
        .push(archetype);
    Ok(())
}

/// Delete a custom archetype identified by (name, phase, position_group).
#[tauri::command]
pub fn delete_custom_archetype(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    name: String,
    phase: String,
    position_group: String,
) -> Result<(), String> {
    let archs = &state.archetypes;
    let before = archs
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .len();
    archs
        .write()
        .map_err(|e| format!("State lock error: {e}"))?
        .retain(|a| {
            !(a.is_custom && a.name == name && a.phase == phase && a.position_group == position_group)
        });
    if archs
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .len() == before
    {
        return Err(format!(
            "Custom archetype '{}' ({}, {}) not found",
            name, phase, position_group
        ));
    }

    let customs: Vec<Archetype> = archs
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .iter()
        .filter(|a| a.is_custom)
        .cloned()
        .collect();
    if customs.is_empty() {
        custom_archetypes::delete_custom_archetypes_file(&app)?;
    } else {
        custom_archetypes::save_custom_archetypes(&app, &customs)?;
    }
    Ok(())
}
