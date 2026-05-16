use std::path::PathBuf;
use tauri::Manager;

use crate::custom_metrics::{CustomMetric, MetricProvenance};

const PRESET_FILE: &str = "preset_metrics.json";

const BUNDLED: &str = include_str!("../presets/community_metrics.json");

fn preset_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map(|p| p.join(PRESET_FILE))
        .map_err(|e| format!("app data dir: {e}"))
}

pub fn load(app: &tauri::AppHandle) -> Vec<CustomMetric> {
    let path = match preset_path(app) {
        Ok(p) => p,
        Err(_) => return Vec::new(),
    };
    if !path.exists() {
        return Vec::new();
    }
    let json = match std::fs::read_to_string(&path) {
        Ok(s) => s,
        Err(_) => return Vec::new(),
    };
    let mut list: Vec<CustomMetric> = serde_json::from_str(&json).unwrap_or_default();
    for m in &mut list {
        m.provenance = MetricProvenance::Preset;
    }
    list
}

pub fn save(app: &tauri::AppHandle, metrics: &[CustomMetric]) -> Result<(), String> {
    let path = preset_path(app)?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("mkdir: {e}"))?;
    }
    if metrics.is_empty() {
        if path.exists() {
            std::fs::remove_file(&path).map_err(|e| e.to_string())?;
        }
        return Ok(());
    }
    let json = serde_json::to_string_pretty(metrics)
        .map_err(|e| e.to_string())?;
    std::fs::write(&path, json.as_bytes()).map_err(|e| e.to_string())
}

pub fn seed(app: &tauri::AppHandle) -> Vec<CustomMetric> {
    let existing = load(app);

    let mut bundled: Vec<CustomMetric> = match serde_json::from_str(BUNDLED) {
        Ok(v) => v,
        Err(e) => {
            eprintln!("failed to parse bundled preset metrics: {e}");
            return existing;
        }
    };

    for m in &mut bundled {
        m.provenance = MetricProvenance::Preset;
    }

    let bundled_names: Vec<String> = bundled
        .iter()
        .map(|m| m.name.clone())
        .collect();

    let mut merged: Vec<CustomMetric> = existing
        .into_iter()
        .filter(|m| !bundled_names.contains(&m.name))
        .collect();
    merged.append(&mut bundled);

    if let Err(e) = save(app, &merged) {
        eprintln!("failed to save preset metrics after seed: {e}");
    }

    merged
}

pub fn delete_file(app: &tauri::AppHandle) -> Result<(), String> {
    let path = preset_path(app)?;
    if path.exists() {
        std::fs::remove_file(&path).map_err(|e| e.to_string())?;
    }
    Ok(())
}
