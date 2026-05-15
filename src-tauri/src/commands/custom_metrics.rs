use tauri::State;

use crate::custom_metrics::{self, CustomMetric, MetricProvenance};
use crate::preset_metrics;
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

    let mut metric = metric;
    metric.provenance = MetricProvenance::User;
    metric.source = None;

    let mut guard = state
        .custom_metrics
        .write()
        .map_err(|e| format!("lock: {e}"))?;
    guard.retain(|m| !(m.name == metric.name && m.provenance == MetricProvenance::User));
    guard.push(metric.clone());
    custom_metrics::save(&app, &guard)?;
    Ok(())
}

fn find_metric_provenance(
    state: &State<AppState>,
    name: &str,
) -> Option<MetricProvenance> {
    state
        .custom_metrics
        .read()
        .ok()
        .and_then(|g| {
            g.iter()
                .find(|m| m.name == name)
                .map(|m| m.provenance.clone())
        })
}

fn find_archetypes_referencing_metric(
    state: &State<AppState>,
    metric_name: &str,
) -> Vec<String> {
    state
        .archetypes
        .read()
        .ok()
        .map(|g| {
            g.iter()
                .filter(|a| a.metrics.iter().any(|m| m.metric_name == metric_name))
                .map(|a| format!("{} ({})", a.name, a.phase))
                .collect()
        })
        .unwrap_or_default()
}

#[tauri::command]
pub fn delete_custom_metric(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    name: String,
) -> Result<(), String> {
    let provenance = find_metric_provenance(&state, &name).ok_or_else(|| {
        format!("Metric '{}' not found", name)
    })?;

    let referencing = find_archetypes_referencing_metric(&state, &name);
    if !referencing.is_empty() {
        return Err(format!(
            "Cannot delete metric '{}': referenced by archetype(s) {}",
            name,
            referencing.join(", ")
        ));
    }

    let mut guard = state
        .custom_metrics
        .write()
        .map_err(|e| format!("lock: {e}"))?;
    guard.retain(|m| m.name != name);

    match provenance {
        MetricProvenance::User => {
            let user_metrics: Vec<CustomMetric> = guard
                .iter()
                .filter(|m| m.provenance == MetricProvenance::User)
                .cloned()
                .collect();
            custom_metrics::save(&app, &user_metrics)?;
        }
        MetricProvenance::Preset => {
            let preset_metrics_list: Vec<CustomMetric> = guard
                .iter()
                .filter(|m| m.provenance == MetricProvenance::Preset)
                .cloned()
                .collect();
            if preset_metrics_list.is_empty() {
                preset_metrics::delete_file(&app)?;
            } else {
                preset_metrics::save(&app, &preset_metrics_list)?;
            }
        }
    }

    Ok(())
}

#[tauri::command]
pub fn restore_preset_metrics(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
) -> Result<Vec<CustomMetric>, String> {
    let seeded = preset_metrics::seed(&app);

    {
        let mut guard = state
            .custom_metrics
            .write()
            .map_err(|e| format!("lock: {e}"))?;

        guard.retain(|m| m.provenance != MetricProvenance::Preset);

        let existing_names: Vec<String> = guard
            .iter()
            .map(|m| m.name.clone())
            .collect();

        for m in &seeded {
            if !existing_names.contains(&m.name) {
                guard.push(m.clone());
            }
        }
    }

    get_custom_metrics(state)
}
