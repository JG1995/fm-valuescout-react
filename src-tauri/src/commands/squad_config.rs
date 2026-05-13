use tauri::AppHandle;

use crate::squad_config::{self, SquadConfig};

#[tauri::command]
pub fn get_squad_config(app: AppHandle) -> SquadConfig {
    squad_config::load(&app)
}

#[tauri::command]
pub fn set_squad_tactic(
    app: AppHandle,
    tactic_id: Option<String>,
) -> Result<SquadConfig, String> {
    let mut config = squad_config::load(&app);
    config.selected_tactic_id = tactic_id;
    squad_config::save(&app, &config)?;
    Ok(config)
}
