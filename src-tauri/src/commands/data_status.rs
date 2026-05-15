use arrow::array::Array;
use serde::Serialize;
use tauri::State;

use crate::state::AppState;

#[derive(Serialize)]
pub struct DataStatus {
    pub has_scouting: bool,
    pub has_squad: bool,
    pub scouting_count: u32,
    pub squad_count: u32,
    pub squad_avg_age: Option<f64>,
}

#[tauri::command]
pub fn get_data_status(state: State<AppState>) -> Result<DataStatus, String> {
    let guard = state
        .players
        .read()
        .map_err(|e| format!("State lock error: {e}"))?;

    let Some(data) = guard.as_ref() else {
        return Ok(DataStatus {
            has_scouting: false,
            has_squad: false,
            scouting_count: 0,
            squad_count: 0,
            squad_avg_age: None,
        });
    };

    let raw = &data.raw;
    let src_idx = raw
        .schema()
        .index_of("source")
        .map_err(|_| "Schema missing 'source' column".to_string())?;
    let src_arr = raw
        .column(src_idx)
        .as_any()
        .downcast_ref::<arrow::array::Int8Array>()
        .ok_or("source column is not Int8")?;

    let mut scouting_count: u32 = 0;
    let mut squad_count: u32 = 0;
    for i in 0..raw.num_rows() {
        match src_arr.value(i) {
            0 => scouting_count += 1,
            1 => squad_count += 1,
            _ => {}
        }
    }

    let squad_avg_age = if squad_count > 0 {
        let age_idx = raw
            .schema()
            .index_of("age")
            .map_err(|_| "Schema missing 'age' column".to_string())?;
        let age_arr = raw
            .column(age_idx)
            .as_any()
            .downcast_ref::<arrow::array::Int32Array>()
            .ok_or("age column is not Int32")?;

        let mut sum: f64 = 0.0;
        let mut count: u32 = 0;
        for i in 0..raw.num_rows() {
            if src_arr.value(i) == 1 && !age_arr.is_null(i) {
                sum += age_arr.value(i) as f64;
                count += 1;
            }
        }
        if count > 0 {
            Some(sum / count as f64)
        } else {
            None
        }
    } else {
        None
    };

    Ok(DataStatus {
        has_scouting: scouting_count > 0,
        has_squad: squad_count > 0,
        scouting_count,
        squad_count,
        squad_avg_age,
    })
}
