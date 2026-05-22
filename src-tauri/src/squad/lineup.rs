use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::AppHandle;
use tauri::Manager;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlayerPick {
    pub uid: i64,
    pub name: String,
    pub club: String,
    pub quality_score: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NodePicks {
    pub node_id: String,
    pub position: String,
    pub first: Option<PlayerPick>,
    pub second: Option<PlayerPick>,
    pub third: Option<PlayerPick>,
    pub fourth: Option<PlayerPick>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SavedLineup {
    pub tactic_id: String,
    pub tactic_name: String,
    pub nodes: Vec<NodePicks>,
    pub updated_at: String,
}

fn lineup_path(app_handle: &AppHandle, tactic_id: &str) -> Result<PathBuf, String> {
    app_handle
        .path()
        .app_data_dir()
        .map(|p| p.join("lineups").join(format!("{tactic_id}.json")))
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))
}

pub fn load(app_handle: &AppHandle, tactic_id: &str) -> Option<SavedLineup> {
    let path = lineup_path(app_handle, tactic_id).ok()?;
    match fs::read_to_string(&path) {
        Ok(contents) => serde_json::from_str(&contents).ok(),
        Err(_) => None,
    }
}

pub fn save(app_handle: &AppHandle, lineup: &SavedLineup) -> Result<(), String> {
    let path = lineup_path(app_handle, &lineup.tactic_id)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create lineups dir: {e}"))?;
    }
    let json = serde_json::to_string_pretty(lineup)
        .map_err(|e| format!("Failed to serialize lineup: {e}"))?;
    fs::write(&path, &json).map_err(|e| format!("Failed to write lineup: {e}"))
}

pub fn delete(app_handle: &AppHandle, tactic_id: &str) -> Result<(), String> {
    let path = lineup_path(app_handle, tactic_id)?;
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("Failed to delete lineup: {e}"))?;
    }
    Ok(())
}
