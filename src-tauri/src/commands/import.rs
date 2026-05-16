use std::collections::HashSet;
use std::sync::Arc;
use serde::Serialize;
use tauri::{Emitter, State};
use arrow::array::{Array, BooleanArray, Int8Array};
use arrow::compute;
use arrow::record_batch::RecordBatch;

use crate::state::{AppState, PrecomputedData};
use crate::data::ingest::ingest_csv;
use crate::analysis::percentile::{compute_percentiles, compute_percentiles_by_position, DEFAULT_INVERT_COLUMNS};
use crate::analysis::scoring::compute_all_archetype_scores;
use crate::metric::model::compute_derived_metrics;

#[derive(Serialize)]
pub struct ImportResponse {
    pub player_count: usize,
}

#[derive(Serialize)]
pub struct RecomputeResponse {
    pub player_count: usize,
}

fn source_column_idx(schema: &arrow::datatypes::Schema) -> Result<usize, String> {
    schema
        .index_of("source")
        .map_err(|_| "Schema missing 'source' column".to_string())
}

fn uid_column_idx(schema: &arrow::datatypes::Schema) -> Result<usize, String> {
    schema
        .index_of("uid")
        .map_err(|_| "Schema missing 'uid' column".to_string())
}

fn keep_only_squad_rows(existing: &RecordBatch) -> Result<RecordBatch, String> {
    let src_idx = source_column_idx(&existing.schema())?;
    let src_arr = existing
        .column(src_idx)
        .as_any()
        .downcast_ref::<Int8Array>()
        .ok_or("source column is not Int8")?;

    let mut keep = Vec::with_capacity(existing.num_rows());
    for i in 0..existing.num_rows() {
        keep.push(src_arr.value(i) == 1);
    }
    let mask = BooleanArray::from(keep);
    let filtered_cols: Result<Vec<_>, _> = existing
        .columns()
        .iter()
        .map(|col| compute::filter(col.as_ref(), &mask))
        .collect();
    let filtered_cols = filtered_cols.map_err(|e| format!("Filter error: {e}"))?;
    RecordBatch::try_new(existing.schema(), filtered_cols)
        .map_err(|e| format!("RecordBatch construction error: {e}"))
}

fn merge_preserving_squad(
    existing: &RecordBatch,
    new_scouting: &RecordBatch,
) -> Result<RecordBatch, String> {
    let squad_rows = keep_only_squad_rows(existing)?;
    if squad_rows.num_rows() == 0 {
        return Ok(new_scouting.clone());
    }
    compute::concat_batches(&existing.schema(), [&squad_rows, new_scouting])
        .map_err(|e| format!("Concat error: {e}"))
}

fn merge_squad_into_scouting(
    existing: &RecordBatch,
    new_squad: &RecordBatch,
) -> Result<RecordBatch, String> {
    let uid_idx = uid_column_idx(&existing.schema())?;
    let src_idx = source_column_idx(&existing.schema())?;

    let squad_uids: HashSet<i64> = {
        let arr = new_squad
            .column(uid_idx)
            .as_any()
            .downcast_ref::<arrow::array::Int64Array>()
            .ok_or("uid column is not Int64")?;
        (0..new_squad.num_rows()).map(|i| arr.value(i)).collect()
    };

    let uid_arr = existing
        .column(uid_idx)
        .as_any()
        .downcast_ref::<arrow::array::Int64Array>()
        .ok_or("uid column is not Int64")?;
    let src_arr = existing
        .column(src_idx)
        .as_any()
        .downcast_ref::<Int8Array>()
        .ok_or("source column is not Int8")?;

    let mut keep = Vec::with_capacity(existing.num_rows());
    for i in 0..existing.num_rows() {
        let is_scouting = src_arr.value(i) == 0;
        let not_in_squad = !squad_uids.contains(&uid_arr.value(i));
        keep.push(is_scouting && not_in_squad);
    }

    let mask = BooleanArray::from(keep);
    let filtered_cols: Result<Vec<_>, _> = existing
        .columns()
        .iter()
        .map(|col| compute::filter(col.as_ref(), &mask))
        .collect();
    let scouting_rows = filtered_cols.map_err(|e| format!("Filter error: {e}"))?;
    let scouting_rows = RecordBatch::try_new(existing.schema(), scouting_rows)
        .map_err(|e| format!("RecordBatch construction error: {e}"))?;

    compute::concat_batches(&existing.schema(), [&scouting_rows, new_squad])
        .map_err(|e| format!("Concat error: {e}"))
}

#[tauri::command]
pub async fn import_csv(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    path: String,
    source_type: String,
) -> Result<ImportResponse, String> {
    let source: i8 = match source_type.as_str() {
        "scouting" => 0,
        "squad" => 1,
        other => {
            return Err(format!(
                "Unknown source type '{other}'. Use 'scouting' or 'squad'."
            ))
        }
    };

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

    let existing_data = state
        .players
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .clone();

    let app_handle = app.clone();

    let data = tauri::async_runtime::spawn_blocking(move || {
        app_handle.emit("import-progress", 5).ok();

        let new_batch = ingest_csv(&path, source).map_err(|e| e.to_string())?;
        app_handle.emit("import-progress", 30).ok();

        let merged = match (&existing_data, source) {
            (None, 1) => {
                return Err(
                    "Import your scouting pool first. Squad percentiles are meaningless without a reference population.".to_string(),
                );
            }
            (None, 0) => new_batch,
            (Some(existing), 0) => {
                app_handle.emit("import-progress", 32).ok();
                merge_preserving_squad(&existing.raw, &new_batch)?
            }
            (Some(existing), 1) => {
                app_handle.emit("import-progress", 32).ok();
                merge_squad_into_scouting(&existing.raw, &new_batch)?
            }
            _ => unreachable!(),
        };

        let percentiles_all = compute_percentiles(&merged, &merged, DEFAULT_INVERT_COLUMNS);
        app_handle.emit("import-progress", 50).ok();

        let percentiles_all = compute_derived_metrics(&percentiles_all, &custom_metrics)
            .map_err(|e| format!("Derived metrics: {e}"))?;
        app_handle.emit("import-progress", 55).ok();

        let mut percentiles_by_position =
            compute_percentiles_by_position(&merged, DEFAULT_INVERT_COLUMNS);
        let pos_keys: Vec<String> = percentiles_by_position.keys().cloned().collect();
        for pos in pos_keys {
            if let Some(batch) = percentiles_by_position.remove(&pos) {
                let enriched = compute_derived_metrics(&batch, &custom_metrics)
                    .map_err(|e| format!("Derived metrics for {pos}: {e}"))?;
                percentiles_by_position.insert(pos, enriched);
            }
        }
        app_handle.emit("import-progress", 70).ok();

        let archetype_scores =
            compute_all_archetype_scores(&merged, &percentiles_all, &archetypes);
        app_handle.emit("import-progress", 85).ok();

        let data = PrecomputedData {
            raw: merged,
            percentiles_all,
            percentiles_by_position,
            archetype_scores,
        };

        let player_count = data.raw.num_rows();
        app_handle.emit("import-progress", 95).ok();

        Ok::<_, String>((data, player_count))
    })
    .await
    .map_err(|e| format!("Import task failed: {e}"))??;

    *state
        .players
        .write()
        .map_err(|e| format!("State lock error: {e}"))? = Some(Arc::new(data.0));

    state.bump_import_generation();
    state.invalidate_recruitment_cache();

    app.emit("import-progress", 100).ok();

    Ok(ImportResponse {
        player_count: data.1,
    })
}

#[tauri::command]
pub async fn recompute_derived(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
) -> Result<RecomputeResponse, String> {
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

    let existing_data = state
        .players
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .clone();

    let existing = existing_data
        .ok_or_else(|| "No data imported yet. Import a CSV first.".to_string())?;

    let raw = existing.raw.clone();
    let app_handle = app.clone();

    let data = tauri::async_runtime::spawn_blocking(move || {
        app_handle.emit("recompute-progress", 0).ok();

        let percentiles_all = compute_percentiles(&raw, &raw, DEFAULT_INVERT_COLUMNS);
        app_handle.emit("recompute-progress", 25).ok();

        let percentiles_all = compute_derived_metrics(&percentiles_all, &custom_metrics)
            .map_err(|e| format!("Derived metrics: {e}"))?;
        app_handle.emit("recompute-progress", 40).ok();

        let mut percentiles_by_position =
            compute_percentiles_by_position(&raw, DEFAULT_INVERT_COLUMNS);
        let pos_keys: Vec<String> = percentiles_by_position.keys().cloned().collect();
        for pos in pos_keys {
            if let Some(batch) = percentiles_by_position.remove(&pos) {
                let enriched = compute_derived_metrics(&batch, &custom_metrics)
                    .map_err(|e| format!("Derived metrics for {pos}: {e}"))?;
                percentiles_by_position.insert(pos, enriched);
            }
        }
        app_handle.emit("recompute-progress", 70).ok();

        let archetype_scores =
            compute_all_archetype_scores(&raw, &percentiles_all, &archetypes);
        app_handle.emit("recompute-progress", 90).ok();

        let data = PrecomputedData {
            raw,
            percentiles_all,
            percentiles_by_position,
            archetype_scores,
        };

        let player_count = data.raw.num_rows();
        Ok::<_, String>((data, player_count))
    })
    .await
    .map_err(|e| format!("Recompute task failed: {e}"))??;

    *state
        .players
        .write()
        .map_err(|e| format!("State lock error: {e}"))? = Some(Arc::new(data.0));

    state.bump_import_generation();
    state.invalidate_recruitment_cache();

    app.emit("recompute-progress", 100).ok();

    Ok(RecomputeResponse {
        player_count: data.1,
    })
}
