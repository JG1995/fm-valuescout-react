use std::collections::HashMap;
use serde::Serialize;
use tauri::State;
use arrow::array::{Array, Float64Array, Int32Array, Int64Array};
use arrow::datatypes::DataType;
use arrow::record_batch::RecordBatch;

use crate::state::AppState;
use crate::analysis::league;
use crate::data::arrow as ah;

#[derive(Serialize)]
pub struct PlayerProfile {
    pub uid: i64,
    pub name: String,
    pub nation: String,
    pub second_nation: Option<String>,
    pub club: String,
    pub division: String,
    pub positions: String,
    pub positions_list: Vec<String>,
    pub age: i32,
    pub height: i32,
    pub left_foot: String,
    pub right_foot: String,
    pub current_ability: Option<i32>,
    pub potential_ability: Option<i32>,
    pub transfer_value: Option<i64>,
    pub asking_price: Option<i64>,
    pub wage: Option<i64>,
    pub contract_expiry: Option<String>,
    pub appearances_start: i32,
    pub appearances_sub: i32,
    pub minutes: i32,
    pub source: i8,
    pub average_rating: f64,
    pub league_multiplier: f64,
    pub raw_metrics: HashMap<String, f64>,
    pub percentiles_all: HashMap<String, f64>,
    pub percentiles_by_position: HashMap<String, HashMap<String, f64>>,
    pub archetype_scores: Vec<ArchetypeScore>,
}

#[derive(Serialize)]
pub struct ArchetypeScore {
    pub name: String,
    pub phase: String,
    pub quality_score: f64,
    pub value_score: f64,
}

#[tauri::command]
pub fn get_player_profile(
    state: State<AppState>,
    uid: i64,
) -> Result<PlayerProfile, String> {
    let guard = state
        .players
        .read()
        .map_err(|e| format!("State lock error: {e}"))?;
    let data = guard.as_ref().ok_or("No data imported")?;

    let uid_arr = data
        .raw
        .column(0)
        .as_any()
        .downcast_ref::<Int64Array>()
        .ok_or("uid column is not Int64")?;

    let row = (0..data.raw.num_rows())
        .find(|&i| uid_arr.value(i) == uid)
        .ok_or_else(|| format!("Player with uid {uid} not found"))?;

    let schema = data.raw.schema();
    let metrics_start = schema
        .index_of("goals")
        .map_err(|_| "Schema missing 'goals' column")?;
    let metrics_end = schema
        .index_of("team_goals_per_90")
        .map_err(|_| "Schema missing 'team_goals_per_90' column")?;

    let raw_metrics = extract_metrics(&data.raw, metrics_start, metrics_end, row);
    let percentiles_all = extract_metrics(&data.percentiles_all, metrics_start, metrics_end, row);

    let mut percentiles_by_position: HashMap<String, HashMap<String, f64>> = HashMap::new();
    for (pos, batch) in &data.percentiles_by_position {
        let uid_arr_pos = batch
            .column(0)
            .as_any()
            .downcast_ref::<Int64Array>()
            .ok_or("uid column not Int64")?;
        let pos_row = (0..batch.num_rows()).find(|&i| uid_arr_pos.value(i) == uid);
        if let Some(pr) = pos_row {
            let metrics = extract_metrics(batch, metrics_start, metrics_end, pr);
            percentiles_by_position.insert(pos.clone(), metrics);
        }
    }

    let arch_guard = state
        .archetypes
        .read()
        .map_err(|e| format!("State lock error: {e}"))?;

    let mut archetype_scores = Vec::new();
    for (key, batch) in &data.archetype_scores {
        let batch_uid_arr = batch
            .column(0)
            .as_any()
            .downcast_ref::<Int64Array>()
            .ok_or("uid column not Int64")?;
        if let Some(score_row) = (0..batch.num_rows()).find(|&i| batch_uid_arr.value(i) == uid) {
            let quality_col = batch
                .column(3)
                .as_any()
                .downcast_ref::<Float64Array>()
                .ok_or("quality_score column not Float64")?;
            let value_col = batch
                .column(4)
                .as_any()
                .downcast_ref::<Float64Array>()
                .ok_or("value_score column not Float64")?;
            archetype_scores.push(ArchetypeScore {
                name: key.0.clone(),
                phase: key.1.clone(),
                quality_score: quality_col.value(score_row),
                value_score: value_col.value(score_row),
            });
        }
    }
    drop(arch_guard);

    let division = ah::read_str_by_name(&data.raw, "division", row).unwrap_or("");
    let league_multiplier = league::multiplier(division);

    let profile = PlayerProfile {
        uid,
        name: ah::read_str_by_name(&data.raw, "name", row).unwrap_or("").to_string(),
        nation: ah::read_str_by_name(&data.raw, "nation", row).unwrap_or("").to_string(),
        second_nation: ah::read_str_by_name(&data.raw, "second_nation", row).map(|s| s.to_string()).filter(|s| !s.is_empty()),
        club: ah::read_str_by_name(&data.raw, "club", row).unwrap_or("").to_string(),
        division: division.to_string(),
        positions: ah::read_str_by_name(&data.raw, "positions", row).unwrap_or("").to_string(),
        positions_list: {
            let list_idx = data.raw.schema().index_of("positions_list").unwrap();
            ah::read_string_list_col(&data.raw, list_idx, row)
        },
        age: ah::read_i32_by_name(&data.raw, "age", row).unwrap_or(0),
        height: ah::read_i32_by_name(&data.raw, "height", row).unwrap_or(0),
        left_foot: ah::read_str_by_name(&data.raw, "left_foot", row).unwrap_or("").to_string(),
        right_foot: ah::read_str_by_name(&data.raw, "right_foot", row).unwrap_or("").to_string(),
        current_ability: ah::read_i32_by_name(&data.raw, "current_ability", row),
        potential_ability: ah::read_i32_by_name(&data.raw, "potential_ability", row),
        transfer_value: ah::read_i64_by_name(&data.raw, "transfer_value", row),
        asking_price: ah::read_i64_by_name(&data.raw, "asking_price", row),
        wage: ah::read_i64_by_name(&data.raw, "wage", row),
        contract_expiry: ah::read_str_by_name(&data.raw, "contract_expiry", row).map(|s| s.to_string()),
        appearances_start: ah::read_i32_by_name(&data.raw, "appearances_start", row).unwrap_or(0),
        appearances_sub: ah::read_i32_by_name(&data.raw, "appearances_sub", row).unwrap_or(0),
        minutes: ah::read_i32_by_name(&data.raw, "minutes", row).unwrap_or(0),
        source: ah::read_i8_by_name(&data.raw, "source", row).unwrap_or(0),
        average_rating: ah::read_f64_by_name(&data.raw, "average_rating", row).unwrap_or(0.0),
        league_multiplier,
        raw_metrics,
        percentiles_all,
        percentiles_by_position,
        archetype_scores,
    };

    Ok(profile)
}

fn extract_metrics(
    batch: &RecordBatch,
    start: usize,
    end: usize,
    row: usize,
) -> HashMap<String, f64> {
    let mut map = HashMap::new();
    let schema = batch.schema();
    for col_idx in start..=end {
        let field = schema.field(col_idx);
        let name = field.name().clone();
        let col = batch.column(col_idx);
        if col.is_null(row) {
            continue;
        }
        let val = match col.data_type() {
            DataType::Float64 => col
                .as_any()
                .downcast_ref::<Float64Array>()
                .map(|a| a.value(row)),
            DataType::Int32 => col
                .as_any()
                .downcast_ref::<Int32Array>()
                .map(|a| a.value(row) as f64),
            DataType::Int64 => col
                .as_any()
                .downcast_ref::<Int64Array>()
                .map(|a| a.value(row) as f64),
            _ => None,
        };
        if let Some(v) = val {
            map.insert(name, v);
        }
    }
    map
}
