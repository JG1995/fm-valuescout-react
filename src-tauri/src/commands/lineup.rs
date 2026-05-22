use tauri::{AppHandle, State};

use crate::squad::optimizer::{self, OptimizedLineup};
use crate::state::AppState;
use crate::squad::tactic;

#[tauri::command]
pub fn optimize_lineup(
    app: AppHandle,
    state: State<'_, AppState>,
    tactic_id: String,
) -> Result<OptimizedLineup, String> {
    let config = crate::squad::config::load(&app);
    if config.selected_tactic_id.as_deref() != Some(&tactic_id) {
        return Err("The requested tactic does not match the squad's selected tactic.".to_string());
    }

    let guard = state
        .players
        .read()
        .map_err(|e| format!("State lock error: {e}"))?;
    let data = guard.as_ref().ok_or("No data imported")?;

    let archetypes = state
        .archetypes
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .clone();

    let tactics_list = tactic::load_tactics(&app);
    let tactic = tactics_list
        .iter()
        .find(|t| t.id == tactic_id)
        .ok_or_else(|| "Tactic not found".to_string())?;

    let src_idx = data.raw.schema().index_of("source")
        .map_err(|_| "Schema missing 'source' column".to_string())?;
    let src_arr = data.raw.column(src_idx)
        .as_any()
        .downcast_ref::<arrow::array::Int8Array>()
        .ok_or("source column is not Int8")?;

    let squad_count = src_arr
        .iter()
        .filter(|v| *v == Some(1))
        .count();

    if squad_count == 0 {
        return Err("No squad data imported. Import your squad CSV first.".to_string());
    }

    let result = optimizer::optimize(data, tactic, &archetypes);
    Ok(result)
}
