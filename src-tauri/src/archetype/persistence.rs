use std::path::PathBuf;

use crate::archetype::model::{Archetype, ArchetypeProvenance};
use crate::persistence;

const CUSTOM_FILE: &str = "custom_archetypes.json";
const PRESET_FILE: &str = "preset_archetypes.json";
const BUNDLED_PRESETS: &str = include_str!("../../presets/community_archetypes.json");

fn custom_path(app_handle: &tauri::AppHandle) -> Result<PathBuf, String> {
    persistence::app_data_path(app_handle, CUSTOM_FILE)
}

fn preset_path(app_handle: &tauri::AppHandle) -> Result<PathBuf, String> {
    persistence::app_data_path(app_handle, PRESET_FILE)
}

// ── Custom Archetypes ──────────────────────────────────────────────────────

pub fn load_custom_archetypes(app_handle: &tauri::AppHandle) -> Vec<Archetype> {
    let path = match custom_path(app_handle) {
        Ok(p) => p,
        Err(_) => return Vec::new(),
    };
    let mut list: Vec<Archetype> = persistence::load_json(&path);
    for a in &mut list {
        a.provenance = ArchetypeProvenance::User;
    }
    list
}

pub fn save_custom_archetypes(
    app_handle: &tauri::AppHandle,
    archetypes: &[Archetype],
) -> Result<(), String> {
    let path = custom_path(app_handle)?;
    persistence::save_json(&path, archetypes)
}

pub fn delete_custom_archetypes_file(app_handle: &tauri::AppHandle) -> Result<(), String> {
    let path = custom_path(app_handle)?;
    persistence::delete_file(&path)
}

// ── Preset Archetypes ──────────────────────────────────────────────────────

pub fn load_preset_archetypes(app_handle: &tauri::AppHandle) -> Vec<Archetype> {
    let path = match preset_path(app_handle) {
        Ok(p) => p,
        Err(_) => return Vec::new(),
    };
    let mut list: Vec<Archetype> = persistence::load_json(&path);
    for a in &mut list {
        a.provenance = ArchetypeProvenance::Preset;
    }
    list
}

pub fn save_preset_archetypes(
    app_handle: &tauri::AppHandle,
    archetypes: &[Archetype],
) -> Result<(), String> {
    let path = preset_path(app_handle)?;
    persistence::save_json(&path, archetypes)
}

pub fn seed_preset_archetypes(app_handle: &tauri::AppHandle) -> Vec<Archetype> {
    let existing = load_preset_archetypes(app_handle);

    let mut bundled: Vec<Archetype> = match serde_json::from_str(BUNDLED_PRESETS) {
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

    if let Err(e) = save_preset_archetypes(app_handle, &merged) {
        eprintln!("failed to save preset archetypes after seed: {e}");
    }

    merged
}

pub fn delete_preset_file(app_handle: &tauri::AppHandle) -> Result<(), String> {
    let path = preset_path(app_handle)?;
    persistence::delete_file(&path)
}

// ── Command-friendly wrappers (replaces preset_archetypes.rs) ───────────────

pub fn seed(app: &tauri::AppHandle) -> Vec<Archetype> {
    seed_preset_archetypes(app)
}

pub fn load(app: &tauri::AppHandle) -> Vec<Archetype> {
    load_preset_archetypes(app)
}

pub fn save(
    app: &tauri::AppHandle,
    archetypes: &[Archetype],
) -> Result<(), String> {
    save_preset_archetypes(app, archetypes)
}

pub fn delete_file(app: &tauri::AppHandle) -> Result<(), String> {
    delete_preset_file(app)
}
