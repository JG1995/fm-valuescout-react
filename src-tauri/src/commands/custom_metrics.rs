use tauri::State;

use crate::custom_metrics::{self, CustomMetric};
use crate::state::AppState;

#[tauri::command]
pub fn get_custom_metrics(state: State<AppState>) -> Result<Vec<CustomMetric>, String> {
    state
        .custom_metrics
        .read()
        .map(|g| g.clone())
        .map_err(|e| format!("lock: {e}"))
}

#[tauri::command]
pub fn save_custom_metric(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    metric: CustomMetric,
) -> Result<(), String> {
    if metric.name.trim().is_empty() {
        return Err("Name is required".into());
    }
    if metric.formula.trim().is_empty() {
        return Err("Formula is required".into());
    }

    let available = crate::commands::archetypes::builtin_metric_names();

    for r in metric.metric_refs() {
        if !available.contains(&r) {
            return Err(format!("Unknown metric: @{r}"));
        }
    }

    let mut guard = state
        .custom_metrics
        .write()
        .map_err(|e| format!("lock: {e}"))?;
    guard.retain(|m| m.name != metric.name);
    guard.push(metric.clone());
    custom_metrics::save(&app, &guard)?;
    Ok(())
}

#[tauri::command]
pub fn delete_custom_metric(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    name: String,
) -> Result<(), String> {
    let mut guard = state
        .custom_metrics
        .write()
        .map_err(|e| format!("lock: {e}"))?;
    guard.retain(|m| m.name != name);
    custom_metrics::save(&app, &guard)?;
    Ok(())
}
