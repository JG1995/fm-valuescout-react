use crate::custom_metrics::CustomMetric;
use crate::metric_persistence;

pub use metric_persistence::{
    delete_preset_file, load_preset_metrics, save_preset_metrics, seed_preset_metrics,
};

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
