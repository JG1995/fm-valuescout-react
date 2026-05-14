use crate::lineup_data::{self, SavedLineup};
use tauri::AppHandle;

#[tauri::command]
pub fn save_starting_xi(app: AppHandle, lineup: SavedLineup) -> Result<(), String> {
    lineup_data::save(&app, &lineup)
}

#[tauri::command]
pub fn load_starting_xi(
    app: AppHandle,
    tactic_id: String,
) -> Result<Option<SavedLineup>, String> {
    Ok(lineup_data::load(&app, &tactic_id))
}

#[tauri::command]
pub fn delete_starting_xi(app: AppHandle, tactic_id: String) -> Result<(), String> {
    lineup_data::delete(&app, &tactic_id)
}
