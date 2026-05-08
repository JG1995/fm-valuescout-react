// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::borrow::Cow;
use std::sync::Arc;

use arrow::array::{Array, Float64Array, Int32Array, Int64Array};
use arrow::datatypes::{DataType, Field, Schema};
use arrow::record_batch::RecordBatch;
use serde::Serialize;
use std::collections::HashMap;
use tauri::{Emitter, State};
use tauri::ipc::Response;

use fm_valuescout::archetype_loader::MetricWeight;
use fm_valuescout::arrow_ipc::serialize_ipc;
use fm_valuescout::ingest::ingest_csv;
use fm_valuescout::percentile::{
    compute_percentiles, compute_percentiles_by_position, filter_by_positions,
    DEFAULT_INVERT_COLUMNS,
};
use fm_valuescout::scoring::{
    compute_all_archetype_scores, compute_cost_pct_array, compute_quality_score,
    compute_value_score,
};
use fm_valuescout::state::{AppState, PrecomputedData};

/// Lightweight confirmation returned after a successful CSV import.
/// The frontend should call `get_role_scores` to retrieve actual player data
/// for a specific archetype — data is not shown until one is selected.
#[derive(Serialize)]
struct ImportResponse {
    player_count: usize,
}

#[tauri::command]
async fn import_csv(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    path: String,
) -> Result<ImportResponse, String> {
    let archetypes = state.archetypes.clone();
    let app_handle = app.clone();

    let data = tauri::async_runtime::spawn_blocking(move || {
        app_handle.emit("import-progress", 5).ok();

        let raw = ingest_csv(&path).map_err(|e| e.to_string())?;
        app_handle.emit("import-progress", 30).ok();

        let percentiles_all = compute_percentiles(&raw, &raw, DEFAULT_INVERT_COLUMNS);
        app_handle.emit("import-progress", 50).ok();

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

#[tauri::command]
fn get_role_scores(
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

    let archetype_def = state
        .archetypes
        .iter()
        .find(|a| {
            a.name == archetype && a.phase == phase && a.position_group == position_group
        })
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
            Cow::Borrowed(
                data.percentiles_by_position
                    .get(pos)
                    .unwrap_or(&data.percentiles_all),
            )
        }
        "position" => {
            let computed = compute_percentiles(&filtered, &filtered, DEFAULT_INVERT_COLUMNS);
            Cow::Owned(computed)
        }
        _ => Cow::Borrowed(&data.percentiles_all),
    };

    let _scores = data
        .archetype_scores
        .get(&(archetype.clone(), phase.clone(), position_group.clone()))
        .ok_or_else(|| {
            format!(
                "No scores computed for archetype '{archetype}' ({phase}, {position_group})"
            )
        })?;

    let result = build_result_batch(&filtered, &percentiles, &archetype_def.metrics)?;

    let ipc_bytes = serialize_ipc(&result).map_err(|e| e.to_string())?;
    Ok(Response::new(ipc_bytes))
}

/// Return the full list of loaded archetypes so the frontend can
/// populate the position-group and archetype dropdowns.
#[tauri::command]
fn get_archetypes(state: State<AppState>) -> Result<Vec<fm_valuescout::archetype_loader::Archetype>, String> {
    Ok(state.archetypes.clone())
}

/// Join three row-disjoint batches on `uid`, producing a lean result batch with:
///   - Player identity: uid, name, club, nation, positions, age, transfer_value,
///     appearances_start, appearances_sub
///   - Scores: quality_score, value_score
///   - Archetype-relevant metric raw values + computed percentile columns
///     (each metric gets both `{metric_name}` for raw value and `{metric_name}_pct` for percentile)
fn build_result_batch(
    filtered: &RecordBatch,
    percentiles: &RecordBatch,
    archetype_metrics: &[MetricWeight],
) -> Result<RecordBatch, String> {
    let num_rows = filtered.num_rows();

    let uid_idx = filtered
        .schema()
        .index_of("uid")
        .map_err(|_| "filtered batch missing 'uid'".to_string())?;
    let name_idx = filtered
        .schema()
        .index_of("name")
        .map_err(|_| "filtered batch missing 'name'".to_string())?;
    let age_idx = filtered
        .schema()
        .index_of("age")
        .map_err(|_| "filtered batch missing 'age'".to_string())?;
    let club_idx = filtered
        .schema()
        .index_of("club")
        .map_err(|_| "filtered batch missing 'club'".to_string())?;
    let positions_idx = filtered
        .schema()
        .index_of("positions")
        .map_err(|_| "filtered batch missing 'positions'".to_string())?;
    let nation_idx = filtered
        .schema()
        .index_of("nation")
        .map_err(|_| "filtered batch missing 'nation'".to_string())?;
    let second_nation_idx = filtered
        .schema()
        .index_of("second_nation")
        .map_err(|_| "filtered batch missing 'second_nation'".to_string())?;
    let transfer_value_idx = filtered
        .schema()
        .index_of("transfer_value")
        .map_err(|_| "filtered batch missing 'transfer_value'".to_string())?;
    let appearances_start_idx = filtered
        .schema()
        .index_of("appearances_start")
        .map_err(|_| "filtered batch missing 'appearances_start'".to_string())?;
    let appearances_sub_idx = filtered
        .schema()
        .index_of("appearances_sub")
        .map_err(|_| "filtered batch missing 'appearances_sub'".to_string())?;

    let filtered_uids = downcast_uid_array(filtered, uid_idx)?;
    let pct_map = build_uid_index_map(percentiles)?;

    let pct_metric_indices: Vec<usize> = archetype_metrics
        .iter()
        .map(|m| {
            percentiles
                .schema()
                .index_of(&m.metric_name)
                .map_err(|_| {
                    format!(
                        "Metric '{}' (from archetype definition) not found in percentiles schema",
                        m.metric_name
                    )
                })
        })
        .collect::<Result<Vec<_>, String>>()?;

    let raw_metric_indices: Vec<usize> = archetype_metrics
        .iter()
        .map(|m| {
            filtered
                .schema()
                .index_of(&m.metric_name)
                .map_err(|_| {
                    format!(
                        "Metric '{}' (from archetype definition) not found in filtered data schema",
                        m.metric_name
                    )
                })
        })
        .collect::<Result<Vec<_>, String>>()?;

    let cost_pcts = compute_cost_pct_array(filtered);

    let mut quality_builder = arrow::array::Float64Builder::with_capacity(num_rows);
    let mut value_builder = arrow::array::Float64Builder::with_capacity(num_rows);
    let mut pct_metric_builders: Vec<arrow::array::Float64Builder> = (0..archetype_metrics.len())
        .map(|_| arrow::array::Float64Builder::with_capacity(num_rows))
        .collect();
    let mut raw_metric_builders: Vec<arrow::array::Float64Builder> = (0..archetype_metrics.len())
        .map(|_| arrow::array::Float64Builder::with_capacity(num_rows))
        .collect();

    for row in 0..num_rows {
        let uid = filtered_uids.value(row);

        let &p_row = pct_map.get(&uid).ok_or_else(|| {
            format!(
                "Player uid {uid} present in filtered data but missing from percentiles batch"
            )
        })?;

        let quality = compute_quality_score(archetype_metrics, percentiles, p_row);
        let value = compute_value_score(quality, cost_pcts.value(row));
        quality_builder.append_value(quality);
        value_builder.append_value(value);

        for (i, &col_idx) in pct_metric_indices.iter().enumerate() {
            pct_metric_builders[i].append_value(read_f64_at(percentiles, col_idx, p_row));
        }
        for (i, &raw_idx) in raw_metric_indices.iter().enumerate() {
            let raw_col = filtered.column(raw_idx);
            if raw_col.is_null(row) {
                raw_metric_builders[i].append_null();
            } else {
                raw_metric_builders[i].append_value(read_f64_at(filtered, raw_idx, row));
            }
        }
    }

    let mut fields = vec![
        Field::new("uid", DataType::Int64, false),
        Field::new("name", DataType::Utf8, false),
        Field::new("club", DataType::Utf8, false),
        Field::new("nation", DataType::Utf8, false),
        Field::new("second_nation", DataType::Utf8, false),
        Field::new("positions", DataType::Utf8, false),
        Field::new("age", DataType::Int32, false),
        Field::new("transfer_value", DataType::Int64, true),
        Field::new("appearances_start", DataType::Int32, false),
        Field::new("appearances_sub", DataType::Int32, false),
        Field::new("quality_score", DataType::Float64, false),
        Field::new("value_score", DataType::Float64, false),
    ];

    let mut columns: Vec<Arc<dyn Array>> = vec![
        filtered.column(uid_idx).clone(),
        filtered.column(name_idx).clone(),
        filtered.column(club_idx).clone(),
        filtered.column(nation_idx).clone(),
        filtered.column(second_nation_idx).clone(),
        filtered.column(positions_idx).clone(),
        filtered.column(age_idx).clone(),
        filtered.column(transfer_value_idx).clone(),
        filtered.column(appearances_start_idx).clone(),
        filtered.column(appearances_sub_idx).clone(),
        Arc::new(quality_builder.finish()),
        Arc::new(value_builder.finish()),
    ];

    for (i, mw) in archetype_metrics.iter().enumerate() {
        fields.push(Field::new(&mw.metric_name, DataType::Float64, true));
        columns.push(Arc::new(raw_metric_builders[i].finish()));
        fields.push(Field::new(&format!("{}_pct", mw.metric_name), DataType::Float64, true));
        columns.push(Arc::new(pct_metric_builders[i].finish()));
    }

    let schema = Arc::new(Schema::new(fields));
    RecordBatch::try_new(schema, columns)
        .map_err(|e| format!("Failed to construct result RecordBatch: {e}"))
}

// ── Small helpers ──────────────────────────────────────────────────────

/// Extract the `uid` column as `Int64Array`.
fn downcast_uid_array<'a>(batch: &'a RecordBatch, idx: usize) -> Result<&'a Int64Array, String> {
    batch.column(idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .ok_or_else(|| "uid column is not Int64".to_string())
}

/// Build a `HashMap<uid, row_index>` for a batch that has a `uid` column at index 0.
///
/// All precomputed batches (`percentiles_all`, `percentiles_by_position[*]`,
/// `archetype_scores[*]`) store uid in column 0, so we use that directly
/// rather than looking up by name each time.
fn build_uid_index_map(batch: &RecordBatch) -> Result<HashMap<i64, usize>, String> {
    let uid_arr = batch
        .column(0)
        .as_any()
        .downcast_ref::<Int64Array>()
        .ok_or("uid column (col 0) is not Int64")?;
    Ok((0..batch.num_rows())
        .map(|i| (uid_arr.value(i), i))
        .collect())
}

/// Read a numeric value from a percentile batch column, handling both
/// `Float64` and `Int32` types. Returns `0.0` for nulls.
fn read_f64_at(batch: &RecordBatch, col_idx: usize, row: usize) -> f64 {
    let col = batch.column(col_idx);
    if col.is_null(row) {
        return 0.0;
    }
    match col.data_type() {
        DataType::Float64 => col
            .as_any()
            .downcast_ref::<Float64Array>()
            .expect("Float64Array expected")
            .value(row),
        DataType::Int32 => col
            .as_any()
            .downcast_ref::<Int32Array>()
            .expect("Int32Array expected")
            .value(row) as f64,
        DataType::Int64 => col
            .as_any()
            .downcast_ref::<Int64Array>()
            .expect("Int64Array expected")
            .value(row) as f64,
        _ => 0.0,
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState::new())
        .invoke_handler(tauri::generate_handler![import_csv, get_role_scores, get_archetypes])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
