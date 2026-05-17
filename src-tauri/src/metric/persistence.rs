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

    let merged = merge_presets(existing, bundled);

    if let Err(e) = save_preset_metrics(app_handle, &merged) {
        eprintln!("failed to save preset metrics after seed: {e}");
    }

    merged
}

/// Merge existing presets with bundled presets. Existing metrics whose names
/// collide with bundled ones are dropped in favor of the bundled version.
pub(crate) fn merge_presets(
    existing: Vec<CustomMetric>,
    mut bundled: Vec<CustomMetric>,
) -> Vec<CustomMetric> {
    let bundled_names: Vec<String> = bundled.iter().map(|m| m.name.clone()).collect();

    let mut merged: Vec<CustomMetric> = existing
        .into_iter()
        .filter(|m| !bundled_names.contains(&m.name))
        .collect();
    merged.append(&mut bundled);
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

#[cfg(test)]
mod tests {
    use super::*;

    fn make_metric(name: &str, provenance: MetricProvenance) -> CustomMetric {
        CustomMetric {
            name: name.into(),
            description: None,
            formula: "@x".into(),
            provenance,
            source: None,
        }
    }

    // ── BUNDLED_PRESETS parsing ───────────────────────────────────────────

    #[test]
    fn bundled_presets_parses_as_valid_custom_metrics() {
        let metrics: Vec<CustomMetric> = serde_json::from_str(BUNDLED_PRESETS)
            .expect("BUNDLED_PRESETS should be valid JSON Vec<CustomMetric>");
        assert!(!metrics.is_empty(), "bundled presets should not be empty");
        for m in &metrics {
            assert!(!m.name.is_empty(), "each metric should have a name");
            assert!(!m.formula.is_empty(), "each metric should have a formula");
        }
    }

    #[test]
    fn bundled_presets_all_have_at_least_one_ref() {
        let metrics: Vec<CustomMetric> = serde_json::from_str(BUNDLED_PRESETS).unwrap();
        for m in &metrics {
            assert!(!m.metric_refs().is_empty(),
                "metric '{}' should reference at least one @-ref, formula: {}",
                m.name, m.formula
            );
        }
    }

    #[test]
    fn bundled_presets_have_unique_names() {
        let metrics: Vec<CustomMetric> = serde_json::from_str(BUNDLED_PRESETS).unwrap();
        let names: Vec<&str> = metrics.iter().map(|m| m.name.as_str()).collect();
        let unique: std::collections::HashSet<&str> = names.iter().copied().collect();
        assert_eq!(names.len(), unique.len(), "bundled preset names should be unique");
    }

    // ── merge_presets ────────────────────────────────────────────────────

    #[test]
    fn merge_presets_bundled_overwrites_existing_same_name() {
        let existing = vec![make_metric("A", MetricProvenance::Preset)];
        let bundled = vec![make_metric("A", MetricProvenance::Preset)];
        let merged = merge_presets(existing, bundled);
        assert_eq!(merged.len(), 1);
        // The bundled version wins
        assert_eq!(merged[0].name, "A");
    }

    #[test]
    fn merge_presets_keeps_existing_with_different_name() {
        let existing = vec![make_metric("B", MetricProvenance::Preset)];
        let bundled = vec![make_metric("A", MetricProvenance::Preset)];
        let merged = merge_presets(existing, bundled);
        assert_eq!(merged.len(), 2);
        let names: Vec<&str> = merged.iter().map(|m| m.name.as_str()).collect();
        assert!(names.contains(&"A"));
        assert!(names.contains(&"B"));
    }

    #[test]
    fn merge_presets_empty_existing_returns_bundled() {
        let bundled = vec![
            make_metric("A", MetricProvenance::Preset),
            make_metric("B", MetricProvenance::Preset),
        ];
        let merged = merge_presets(vec![], bundled);
        assert_eq!(merged.len(), 2);
    }

    #[test]
    fn merge_presets_empty_bundled_returns_existing() {
        let existing = vec![make_metric("X", MetricProvenance::Preset)];
        let merged = merge_presets(existing, vec![]);
        assert_eq!(merged.len(), 1);
        assert_eq!(merged[0].name, "X");
    }

    #[test]
    fn merge_presets_both_empty_returns_empty() {
        let merged = merge_presets(vec![], vec![]);
        assert!(merged.is_empty());
    }

    #[test]
    fn merge_presets_multiple_collisions() {
        let existing = vec![
            make_metric("A", MetricProvenance::Preset),
            make_metric("B", MetricProvenance::Preset),
            make_metric("C", MetricProvenance::Preset),
        ];
        let bundled = vec![
            make_metric("A", MetricProvenance::Preset),
            make_metric("C", MetricProvenance::Preset),
            make_metric("D", MetricProvenance::Preset),
        ];
        let merged = merge_presets(existing, bundled);
        // A and C from existing are dropped; B kept; A, C, D from bundled added
        let names: Vec<&str> = merged.iter().map(|m| m.name.as_str()).collect();
        assert_eq!(names.len(), 4);
        assert!(names.contains(&"B"));
        assert!(names.contains(&"A"));
        assert!(names.contains(&"C"));
        assert!(names.contains(&"D"));
    }

    #[test]
    fn merge_presets_bundled_appended_after_existing() {
        let existing = vec![make_metric("old", MetricProvenance::Preset)];
        let bundled = vec![make_metric("new", MetricProvenance::Preset)];
        let merged = merge_presets(existing, bundled);
        assert_eq!(merged[0].name, "old");
        assert_eq!(merged[1].name, "new");
    }
}
