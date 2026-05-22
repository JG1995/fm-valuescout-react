use std::collections::HashSet;
use std::sync::Arc;
use serde::Serialize;
use tauri::{Emitter, State};
use arrow::array::{Array, BooleanArray, Int8Array};
use arrow::compute;
use arrow::record_batch::RecordBatch;

use crate::state::{AppState, PrecomputedData};
use crate::data::ingest::ingest_csv;
use crate::persistence;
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
            compute_all_archetype_scores(&merged, &percentiles_all, &archetypes)
                .map_err(|e| format!("Archetype scoring: {e}"))?;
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

    let raw_path = persistence::app_data_path(&app, "player_data.arrow")?;
    persistence::save_record_batch(&raw_path, &data.0.raw)?;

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
            compute_all_archetype_scores(&raw, &percentiles_all, &archetypes)
                .map_err(|e| format!("Archetype scoring: {e}"))?;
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

    let raw_path = persistence::app_data_path(&app, "player_data.arrow")?;
    persistence::save_record_batch(&raw_path, &data.0.raw)?;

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

#[cfg(test)]
mod tests {
    use super::*;
    use arrow::array::{Int64Array, Int8Array, StringArray};
    use arrow::datatypes::{DataType, Field, Schema};
    use std::sync::Arc;

    // ── keep_only_squad_rows ────────────────────────────────────────────

    #[test]
    fn keep_only_squad_rows_filters_correctly() {
        let batch = make_merge_batch(&[1, 2, 3], &[0, 1, 0], &["A", "B", "C"]);
        let result = keep_only_squad_rows(&batch).unwrap();
        assert_eq!(result.num_rows(), 1);

        let uid_arr = result.column(0).as_any().downcast_ref::<Int64Array>().unwrap();
        assert_eq!(uid_arr.value(0), 2);
    }

    #[test]
    fn keep_only_squad_rows_multiple_squad() {
        let batch = make_merge_batch(&[1, 2, 3, 4], &[1, 0, 1, 0], &["A", "B", "C", "D"]);
        let result = keep_only_squad_rows(&batch).unwrap();
        assert_eq!(result.num_rows(), 2);

        let uid_arr = result.column(0).as_any().downcast_ref::<Int64Array>().unwrap();
        assert_eq!(uid_arr.value(0), 1);
        assert_eq!(uid_arr.value(1), 3);
    }

    #[test]
    fn keep_only_squad_rows_no_squad() {
        let batch = make_merge_batch(&[1, 2], &[0, 0], &["A", "B"]);
        let result = keep_only_squad_rows(&batch).unwrap();
        assert_eq!(result.num_rows(), 0);
    }

    #[test]
    fn keep_only_squad_rows_all_squad() {
        let batch = make_merge_batch(&[1, 2], &[1, 1], &["A", "B"]);
        let result = keep_only_squad_rows(&batch).unwrap();
        assert_eq!(result.num_rows(), 2);
    }

    // ── merge_preserving_squad ──────────────────────────────────────────

    #[test]
    fn merge_preserving_squad_keeps_existing_squad() {
        // Existing: 1 player scouting, 1 player squad
        let existing = make_merge_batch(&[10, 20], &[0, 1], &["Scout", "Squad"]);
        // New: 2 scouting players
        let new_scouting = make_merge_batch(&[30, 40], &[0, 0], &["New1", "New2"]);

        let result = merge_preserving_squad(&existing, &new_scouting).unwrap();
        // Should have: existing squad (20) + new scouting (30, 40) = 3 rows
        assert_eq!(result.num_rows(), 3);

        let uid_arr = result.column(0).as_any().downcast_ref::<Int64Array>().unwrap();
        let uids: Vec<i64> = (0..result.num_rows()).map(|i| uid_arr.value(i)).collect();
        assert!(uids.contains(&20), "existing squad player should be preserved");
        assert!(uids.contains(&30), "new scouting player should be added");
        assert!(uids.contains(&40), "new scouting player should be added");
        assert!(!uids.contains(&10), "existing scouting player should be replaced");
    }

    #[test]
    fn merge_preserving_squad_no_existing_squad() {
        let existing = make_merge_batch(&[10, 20], &[0, 0], &["A", "B"]);
        let new_scouting = make_merge_batch(&[30, 40], &[0, 0], &["C", "D"]);

        let result = merge_preserving_squad(&existing, &new_scouting).unwrap();
        // No squad to preserve, so result should just be the new scouting
        assert_eq!(result.num_rows(), 2);

        let uid_arr = result.column(0).as_any().downcast_ref::<Int64Array>().unwrap();
        let uids: Vec<i64> = (0..result.num_rows()).map(|i| uid_arr.value(i)).collect();
        assert_eq!(uids, vec![30, 40]);
    }

    // ── merge_squad_into_scouting ───────────────────────────────────────

    #[test]
    fn merge_squad_into_scouting_replaces_squad() {
        // Existing: 2 scouting + 1 old squad
        let existing = make_merge_batch(&[10, 20, 30], &[0, 0, 1], &["Sc1", "Sc2", "OldSquad"]);
        // New squad: 2 players
        let new_squad = make_merge_batch(&[40, 50], &[1, 1], &["NewS1", "NewS2"]);

        let result = merge_squad_into_scouting(&existing, &new_squad).unwrap();
        // Should have: existing scouting (10, 20) + new squad (40, 50) = 4 rows
        // Old squad (30) should be removed
        assert_eq!(result.num_rows(), 4);

        let uid_arr = result.column(0).as_any().downcast_ref::<Int64Array>().unwrap();
        let uids: Vec<i64> = (0..result.num_rows()).map(|i| uid_arr.value(i)).collect();
        assert!(uids.contains(&10), "existing scouting should be kept");
        assert!(uids.contains(&20), "existing scouting should be kept");
        assert!(uids.contains(&40), "new squad should be added");
        assert!(uids.contains(&50), "new squad should be added");
        assert!(!uids.contains(&30), "old squad should be removed");
    }

    #[test]
    fn merge_squad_into_scouting_deduplicates_overlapping_uids() {
        // Existing: scouting player with uid=10, squad player with uid=20
        let existing = make_merge_batch(&[10, 20], &[0, 1], &["Scout", "Squad"]);
        // New squad includes uid=10 (same as a scouting player)
        let new_squad = make_merge_batch(&[10, 30], &[1, 1], &["SquadA", "SquadB"]);

        let result = merge_squad_into_scouting(&existing, &new_squad).unwrap();

        let uid_arr = result.column(0).as_any().downcast_ref::<Int64Array>().unwrap();
        let uids: Vec<i64> = (0..result.num_rows()).map(|i| uid_arr.value(i)).collect();

        // uid=10 should appear only once (as squad, not as scouting)
        let count_10 = uids.iter().filter(|&&u| u == 10).count();
        assert_eq!(count_10, 1, "uid=10 should appear exactly once after dedup");

        // uid=20 (old squad) should be removed since it's not in new squad
        assert!(!uids.contains(&20), "old squad uid=20 should be removed");

        // uid=30 (new squad) should be present
        assert!(uids.contains(&30), "new squad uid=30 should be added");
    }

    #[test]
    fn merge_squad_into_scouting_no_existing_scouting() {
        // Existing: only squad players
        let existing = make_merge_batch(&[10, 20], &[1, 1], &["S1", "S2"]);
        let new_squad = make_merge_batch(&[30, 40], &[1, 1], &["S3", "S4"]);

        let result = merge_squad_into_scouting(&existing, &new_squad).unwrap();
        // All existing are squad (source=1), none are scouting, so filtered scouting = 0
        // Result should just be the new squad
        assert_eq!(result.num_rows(), 2);

        let uid_arr = result.column(0).as_any().downcast_ref::<Int64Array>().unwrap();
        let uids: Vec<i64> = (0..result.num_rows()).map(|i| uid_arr.value(i)).collect();
        assert!(uids.contains(&30));
        assert!(uids.contains(&40));
    }

    // ── source_column_idx / uid_column_idx ──────────────────────────────

    #[test]
    fn source_column_idx_found() {
        let batch = make_merge_batch(&[1], &[0], &["A"]);
        let idx = source_column_idx(&batch.schema()).unwrap();
        assert_eq!(idx, 1, "source should be at index 1");
    }

    #[test]
    fn uid_column_idx_found() {
        let batch = make_merge_batch(&[1], &[0], &["A"]);
        let idx = uid_column_idx(&batch.schema()).unwrap();
        assert_eq!(idx, 0, "uid should be at index 0");
    }

    // ── Helpers ─────────────────────────────────────────────────────────

    fn make_merge_batch(uids: &[i64], sources: &[i8], names: &[&str]) -> RecordBatch {
        let schema = Arc::new(Schema::new(vec![
            Field::new("uid", DataType::Int64, false),
            Field::new("source", DataType::Int8, false),
            Field::new("name", DataType::Utf8, false),
        ]));
        RecordBatch::try_new(
            schema,
            vec![
                Arc::new(Int64Array::from(uids.to_vec())),
                Arc::new(Int8Array::from(sources.to_vec())),
                Arc::new(StringArray::from(names.to_vec())),
            ],
        )
        .unwrap()
    }
}
