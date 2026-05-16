use tauri::AppHandle;

use crate::squad::config::{self, SquadConfig};

#[tauri::command]
pub fn get_squad_config(app: AppHandle) -> SquadConfig {
    config::load(&app)
}

#[tauri::command]
pub fn set_squad_tactic(
    app: AppHandle,
    tactic_id: Option<String>,
) -> Result<SquadConfig, String> {
    let mut config = config::load(&app);
    config.selected_tactic_id = tactic_id;
    config::save(&app, &config)?;
    Ok(config)
}
