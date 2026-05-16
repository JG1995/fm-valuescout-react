use serde::{de::DeserializeOwned, Serialize};
use std::path::PathBuf;
use tauri::Manager;

pub fn app_data_path(app_handle: &tauri::AppHandle, filename: &str) -> Result<PathBuf, String> {
    app_handle
        .path()
        .app_data_dir()
        .map(|p| p.join(filename))
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))
}

pub fn load_json<T: DeserializeOwned>(path: &PathBuf) -> Vec<T> {
    if !path.exists() {
        return Vec::new();
    }
    let json = match std::fs::read_to_string(path) {
        Ok(s) => s,
        Err(_) => return Vec::new(),
    };
    serde_json::from_str(&json).unwrap_or_default()
}

pub fn save_json<T: Serialize>(path: &PathBuf, data: &[T]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("Failed to create dir: {e}"))?;
    }
    if data.is_empty() {
        if path.exists() {
            std::fs::remove_file(path).map_err(|e| e.to_string())?;
        }
        return Ok(());
    }
    let json = serde_json::to_string_pretty(data).map_err(|e| format!("Serialization error: {e}"))?;
    std::fs::write(path, json.as_bytes()).map_err(|e| format!("Write error: {e}"))?;
    Ok(())
}

pub fn delete_file(path: &PathBuf) -> Result<(), String> {
    if path.exists() {
        std::fs::remove_file(path).map_err(|e| e.to_string())?;
    }
    Ok(())
}
