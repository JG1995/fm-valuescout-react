use crate::squad::lineup::{self, SavedLineup};
use tauri::AppHandle;

#[tauri::command]
pub fn save_starting_xi(app: AppHandle, lineup: SavedLineup) -> Result<(), String> {
    lineup::save(&app, &lineup)
}

#[tauri::command]
pub fn load_starting_xi(
    app: AppHandle,
    tactic_id: String,
) -> Result<Option<SavedLineup>, String> {
    Ok(lineup::load(&app, &tactic_id))
}

#[tauri::command]
pub fn delete_starting_xi(app: AppHandle, tactic_id: String) -> Result<(), String> {
    lineup::delete(&app, &tactic_id)
}
