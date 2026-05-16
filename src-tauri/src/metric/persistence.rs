use std::path::PathBuf;

use crate::metric::model::{CustomMetric, MetricProvenance};
use crate::persistence;

const CUSTOM_FILE: &str = "custom_metrics.json";
const PRESET_FILE: &str = "preset_metrics.json";
const BUNDLED_PRESETS: &str = include_str!("../../presets/community_metrics.json");

fn custom_path(app_handle: &tauri::AppHandle) -> Result<PathBuf, String> {
    persistence::app_data_path(app_handle, CUSTOM_FILE)
}

fn preset_path(app_handle: &tauri::AppHandle) -> Result<PathBuf, String> {
    persistence::app_data_path(app_handle, PRESET_FILE)
}

// ── Custom Metrics ────────────────────────────────────────────────────────

pub fn load_custom_metrics(app_handle: &tauri::AppHandle) -> Vec<CustomMetric> {
    let path = match custom_path(app_handle) {
        Ok(p) => p,
        Err(_) => return Vec::new(),
    };
    persistence::load_json(&path)
}

pub fn save_custom_metrics(
    app_handle: &tauri::AppHandle,
    metrics: &[CustomMetric],
) -> Result<(), String> {
    let path = custom_path(app_handle)?;
    persistence::save_json(&path, metrics)
}

// ── Preset Metrics ────────────────────────────────────────────────────

pub fn load_preset_metrics(app_handle: &tauri::AppHandle) -> Vec<CustomMetric> {
    let path = match preset_path(app_handle) {
        Ok(p) => p,
        Err(_) => return Vec::new(),
    };
    let mut list: Vec<CustomMetric> = persistence::load_json(&path);
    for m in &mut list {
        m.provenance = MetricProvenance::Preset;
    }
    list
}

pub fn save_preset_metrics(
    app_handle: &tauri::AppHandle,
    metrics: &[CustomMetric],
) -> Result<(), String> {
    let path = preset_path(app_handle)?;
    persistence::save_json(&path, metrics)
}

pub fn seed_preset_metrics(app_handle: &tauri::AppHandle) -> Vec<CustomMetric> {
    let existing = load_preset_metrics(app_handle);

    let mut bundled: Vec<CustomMetric> = match serde_json::from_str(BUNDLED_PRESETS) {
        Ok(v) => v,
        Err(e) => {
            eprintln!("failed to parse bundled preset metrics: {e}");
            return existing;
        }
    };

    for m in &mut bundled {
        m.provenance = MetricProvenance::Preset;
    }

    let bundled_names: Vec<String> = bundled.iter().map(|m| m.name.clone()).collect();

    let mut merged: Vec<CustomMetric> = existing
        .into_iter()
        .filter(|m| !bundled_names.contains(&m.name))
        .collect();
    merged.append(&mut bundled);

    if let Err(e) = save_preset_metrics(app_handle, &merged) {
        eprintln!("failed to save preset metrics after seed: {e}");
    }

    merged
}

pub fn delete_preset_file(app_handle: &tauri::AppHandle) -> Result<(), String> {
    let path = preset_path(app_handle)?;
    persistence::delete_file(&path)
}

// ── Command-friendly wrappers (replaces preset_metrics.rs) ────────────────

pub fn load(app: &tauri::AppHandle) -> Vec<CustomMetric> {
    load_preset_metrics(app)
}

pub fn save(app: &tauri::AppHandle, metrics: &[CustomMetric]) -> Result<(), String> {
    save_preset_metrics(app, metrics)
}

pub fn seed(app: &tauri::AppHandle) -> Vec<CustomMetric> {
    seed_preset_metrics(app)
}

pub fn delete_file(app: &tauri::AppHandle) -> Result<(), String> {
    delete_preset_file(app)
}
