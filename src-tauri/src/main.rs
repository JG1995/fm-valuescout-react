// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::Arc;

use arrow::record_batch::RecordBatch;
use std::collections::HashMap;
use tauri::State;

use fm_valuescout::archetype_loader::load_default_archetypes;
use fm_valuescout::arrow_ipc::serialize_ipc;
use fm_valuescout::ingest::ingest_csv;
use fm_valuescout::percentile::{
    compute_percentiles, compute_percentiles_by_position, filter_by_position, DEFAULT_INVERT_COLUMNS,
};
use fm_valuescout::scoring::compute_all_archetype_scores;
use fm_valuescout::state::{AppState, PrecomputedData};

#[tauri::command]
fn import_csv(state: State<AppState>, path: String) -> Result<Vec<u8>, String> {
    // 1. Parse CSV
    let raw = ingest_csv(&path).map_err(|e| e.to_string())?;

    // 2. Precompute everything
    let percentiles_all = compute_percentiles(&raw, &raw, DEFAULT_INVERT_COLUMNS);
    let percentiles_by_position = compute_percentiles_by_position(&raw, DEFAULT_INVERT_COLUMNS);
    let archetype_scores = compute_all_archetype_scores(&raw, &percentiles_all, &state.archetypes);

    // 3. Store in state
    let data = PrecomputedData {
        raw: raw.clone(),
        percentiles_all,
        percentiles_by_position,
        archetype_scores,
    };
    *state.players.write().unwrap() = Some(Arc::new(data));

    // 4. Return raw data for the database view
    serialize_ipc(&raw).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_role_scores(
    state: State<AppState>,
    position: String,
    archetype: String,
    comparison_pool: String,
) -> Result<Vec<u8>, String> {
    let guard = state.players.read().unwrap();
    let data = guard.as_ref().ok_or("No data imported")?;

    // 1. Filter to position
    let filtered = filter_by_position(&data.raw, &position);

    // 2. Get precomputed percentiles for chosen pool
    let percentiles = match comparison_pool.as_str() {
        "all" => &data.percentiles_all,
        "position" => data
            .percentiles_by_position
            .get(&position)
            .unwrap_or(&data.percentiles_all),
        _ => &data.percentiles_all,
    };

    // 3. Get precomputed scores for archetype
    let scores = filter_archetype_scores(&data.archetype_scores, &position, &archetype);

    // 4. Build result batch: uid + name + age + club + quality_score + value_score + metric percentiles
    let result = build_result_batch(&filtered, percentiles, &scores);

    serialize_ipc(&result).map_err(|e| e.to_string())
}

fn filter_archetype_scores(
    scores: &HashMap<String, RecordBatch>,
    _position: &str,
    archetype: &str,
) -> RecordBatch {
    scores
        .get(archetype)
        .cloned()
        .unwrap_or_else(|| RecordBatch::new_empty(Arc::new(
            arrow::datatypes::Schema::new(vec![
                arrow::datatypes::Field::new("uid", arrow::datatypes::DataType::Int64, false),
                arrow::datatypes::Field::new("name", arrow::datatypes::DataType::Utf8, false),
                arrow::datatypes::Field::new("archetype", arrow::datatypes::DataType::Utf8, false),
                arrow::datatypes::Field::new("quality_score", arrow::datatypes::DataType::Float64, false),
                arrow::datatypes::Field::new("value_score", arrow::datatypes::DataType::Float64, false),
            ]),
        )))
}

fn build_result_batch(
    filtered: &RecordBatch,
    percentiles: &RecordBatch,
    scores: &RecordBatch,
) -> RecordBatch {
    // TODO: Join filtered + percentiles + scores into result batch
    filtered.clone()
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_process::init())
        .manage(AppState::new())
        .invoke_handler(tauri::generate_handler![import_csv, get_role_scores])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
