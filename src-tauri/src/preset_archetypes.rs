use std::path::PathBuf;
use tauri::Manager;

use crate::archetype_loader::{Archetype, ArchetypeProvenance};

const PRESET_FILE: &str = "preset_archetypes.json";

const BUNDLED: &str = include_str!("../presets/community_archetypes.json");

fn preset_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map(|p| p.join(PRESET_FILE))
        .map_err(|e| format!("app data dir: {e}"))
}

pub fn load(app: &tauri::AppHandle) -> Vec<Archetype> {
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
    let mut list: Vec<Archetype> = serde_json::from_str(&json).unwrap_or_default();
    for a in &mut list {
        a.provenance = ArchetypeProvenance::Preset;
    }
    list
}

pub fn save(app: &tauri::AppHandle, archetypes: &[Archetype]) -> Result<(), String> {
    let path = preset_path(app)?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("mkdir: {e}"))?;
    }
    if archetypes.is_empty() {
        if path.exists() {
            std::fs::remove_file(&path).map_err(|e| e.to_string())?;
        }
        return Ok(());
    }
    let json = serde_json::to_string_pretty(archetypes)
        .map_err(|e| e.to_string())?;
    std::fs::write(&path, json.as_bytes()).map_err(|e| e.to_string())
}

pub fn seed(app: &tauri::AppHandle) -> Vec<Archetype> {
    let existing = load(app);

    let mut bundled: Vec<Archetype> = match serde_json::from_str(BUNDLED) {
        Ok(v) => v,
        Err(e) => {
            eprintln!("failed to parse bundled preset archetypes: {e}");
            return existing;
        }
    };

    for a in &mut bundled {
        a.provenance = ArchetypeProvenance::Preset;
    }

    let bundled_keys: Vec<(String, String)> = bundled
        .iter()
        .map(|a| (a.name.clone(), a.phase.clone()))
        .collect();

    let mut merged: Vec<Archetype> = existing
        .into_iter()
        .filter(|a| !bundled_keys.contains(&(a.name.clone(), a.phase.clone())))
        .collect();
    merged.append(&mut bundled);

    if let Err(e) = save(app, &merged) {
        eprintln!("failed to save preset archetypes after seed: {e}");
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
