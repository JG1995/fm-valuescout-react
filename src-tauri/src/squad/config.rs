use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::AppHandle;
use tauri::Manager;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SquadConfig {
    pub selected_tactic_id: Option<String>,
}

impl Default for SquadConfig {
    fn default() -> Self {
        Self {
            selected_tactic_id: None,
        }
    }
}

fn config_path(app_handle: &AppHandle) -> Result<PathBuf, String> {
    app_handle
        .path()
        .app_data_dir()
        .map(|p| p.join("squad_config.json"))
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))
}

pub fn load(app_handle: &AppHandle) -> SquadConfig {
    let path = match config_path(app_handle) {
        Ok(p) => p,
        Err(_) => return SquadConfig::default(),
    };
    match fs::read_to_string(&path) {
        Ok(contents) => serde_json::from_str(&contents).unwrap_or_default(),
        Err(_) => SquadConfig::default(),
    }
}

pub fn save(app_handle: &AppHandle, config: &SquadConfig) -> Result<(), String> {
    let path = config_path(app_handle)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create data dir: {e}"))?;
    }
    let json = serde_json::to_string_pretty(config)
        .map_err(|e| format!("Failed to serialize squad config: {e}"))?;
    fs::write(&path, &json).map_err(|e| format!("Failed to write squad config: {e}"))
}
