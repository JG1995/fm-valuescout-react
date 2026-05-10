use std::sync::Arc;
use serde::Serialize;
use tauri::{Emitter, State};

use crate::state::{AppState, PrecomputedData};
use crate::ingest::ingest_csv;
use crate::percentile::{compute_percentiles, compute_percentiles_by_position, DEFAULT_INVERT_COLUMNS};
use crate::scoring::compute_all_archetype_scores;
use crate::custom_metrics::compute_derived_metrics;

/// Lightweight confirmation returned after a successful CSV import.
/// The frontend should call `get_role_scores` to retrieve actual player data
/// for a specific archetype — data is not shown until one is selected.
#[derive(Serialize)]
pub struct ImportResponse {
    pub player_count: usize,
}

#[tauri::command]
pub async fn import_csv(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    path: String,
) -> Result<ImportResponse, String> {
    let archetypes = state
        .archetypes
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .clone();

    let custom_metrics = state
        .custom_metrics
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .clone();

    let app_handle = app.clone();

    let data = tauri::async_runtime::spawn_blocking(move || {
        app_handle.emit("import-progress", 5).ok();

        let raw = ingest_csv(&path).map_err(|e| e.to_string())?;
        app_handle.emit("import-progress", 30).ok();

        let percentiles_all = compute_percentiles(&raw, &raw, DEFAULT_INVERT_COLUMNS);
        app_handle.emit("import-progress", 50).ok();

        let percentiles_all =
            compute_derived_metrics(&percentiles_all, &custom_metrics)
                .map_err(|e| format!("Derived metrics: {e}"))?;
        app_handle.emit("import-progress", 55).ok();

        let percentiles_by_position = compute_percentiles_by_position(&raw, DEFAULT_INVERT_COLUMNS);
        app_handle.emit("import-progress", 70).ok();

        let archetype_scores =
            compute_all_archetype_scores(&raw, &percentiles_all, &archetypes);
        app_handle.emit("import-progress", 85).ok();

        let data = PrecomputedData {
            raw,
            percentiles_all,
            percentiles_by_position,
            archetype_scores,
        };

        app_handle.emit("import-progress", 95).ok();

        Ok::<_, String>(data)
    })
    .await
    .map_err(|e| format!("Import task failed: {e}"))??;

    let player_count = data.raw.num_rows();

    *state
        .players
        .write()
        .map_err(|e| format!("State lock error: {e}"))? = Some(Arc::new(data));
    app.emit("import-progress", 100).ok();

    Ok(ImportResponse { player_count })
}
