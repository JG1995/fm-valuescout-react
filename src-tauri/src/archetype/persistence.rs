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

    let merged = merge_presets(existing, bundled);

    if let Err(e) = save_preset_archetypes(app_handle, &merged) {
        eprintln!("failed to save preset archetypes after seed: {e}");
    }

    merged
}

/// Merge existing presets with bundled presets. Existing archetypes whose
/// (name, phase) pair collides with a bundled one are dropped in favor
/// of the bundled version.
pub(crate) fn merge_presets(
    existing: Vec<Archetype>,
    mut bundled: Vec<Archetype>,
) -> Vec<Archetype> {
    let bundled_keys: Vec<(String, String)> = bundled
        .iter()
        .map(|a| (a.name.clone(), a.phase.clone()))
        .collect();

    let mut merged: Vec<Archetype> = existing
        .into_iter()
        .filter(|a| !bundled_keys.contains(&(a.name.clone(), a.phase.clone())))
        .collect();
    merged.append(&mut bundled);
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

#[cfg(test)]
mod tests {
    use super::*;
    use crate::archetype::model::MetricWeight;

    fn make_archetype(name: &str, phase: &str, provenance: ArchetypeProvenance) -> Archetype {
        Archetype {
            name: name.into(),
            phase: phase.into(),
            positions: vec!["GK".into()],
            tags: vec![],
            metrics: vec![MetricWeight { metric_name: "x".into(), weight: 1.0 }],
            provenance,
            source: None,
        }
    }

    // ── BUNDLED_PRESETS parsing ──────────────────────────────────────────

    #[test]
    fn bundled_presets_parses_as_valid_archetypes() {
        let archs: Vec<Archetype> = serde_json::from_str(BUNDLED_PRESETS)
            .expect("BUNDLED_PRESETS should be valid JSON Vec<Archetype>");
        assert!(!archs.is_empty(), "bundled presets should not be empty");
        for a in &archs {
            assert!(!a.name.is_empty(), "each archetype should have a name");
            assert!(!a.metrics.is_empty(), "each archetype should have metrics");
        }
    }

    #[test]
    fn bundled_presets_have_valid_phases() {
        let archs: Vec<Archetype> = serde_json::from_str(BUNDLED_PRESETS).unwrap();
        let valid = ["In-Possession", "Out-of-Possession", "Both"];
        for a in &archs {
            assert!(
                valid.contains(&a.phase.as_str()),
                "archetype '{}' has invalid phase '{}'",
                a.name, a.phase
            );
        }
    }

    #[test]
    fn bundled_presets_have_unique_name_phase_pairs() {
        let archs: Vec<Archetype> = serde_json::from_str(BUNDLED_PRESETS).unwrap();
        let keys: Vec<(String, String)> = archs
            .iter()
            .map(|a| (a.name.clone(), a.phase.clone()))
            .collect();
        let unique: std::collections::HashSet<(String, String)> = keys.iter().cloned().collect();
        assert_eq!(
            keys.len(),
            unique.len(),
            "bundled preset (name, phase) pairs should be unique"
        );
    }

    #[test]
    fn bundled_presets_all_have_at_least_one_position() {
        let archs: Vec<Archetype> = serde_json::from_str(BUNDLED_PRESETS).unwrap();
        for a in &archs {
            assert!(
                !a.positions.is_empty(),
                "archetype '{}' should have at least one position",
                a.name
            );
        }
    }

    // ── merge_presets ────────────────────────────────────────────────────

    #[test]
    fn merge_presets_bundled_overwrites_existing_same_name_and_phase() {
        let existing = vec![make_archetype("A", "In-Possession", ArchetypeProvenance::Preset)];
        let bundled = vec![make_archetype("A", "In-Possession", ArchetypeProvenance::Preset)];
        let merged = merge_presets(existing, bundled);
        assert_eq!(merged.len(), 1);
        assert_eq!(merged[0].name, "A");
    }

    #[test]
    fn merge_presets_same_name_different_phase_keeps_both() {
        let existing = vec![make_archetype("A", "In-Possession", ArchetypeProvenance::Preset)];
        let bundled = vec![make_archetype("A", "Out-of-Possession", ArchetypeProvenance::Preset)];
        let merged = merge_presets(existing, bundled);
        assert_eq!(merged.len(), 2);
    }

    #[test]
    fn merge_presets_keeps_existing_with_different_name() {
        let existing = vec![make_archetype("B", "In-Possession", ArchetypeProvenance::Preset)];
        let bundled = vec![make_archetype("A", "In-Possession", ArchetypeProvenance::Preset)];
        let merged = merge_presets(existing, bundled);
        assert_eq!(merged.len(), 2);
        let names: Vec<&str> = merged.iter().map(|a| a.name.as_str()).collect();
        assert!(names.contains(&"A"));
        assert!(names.contains(&"B"));
    }

    #[test]
    fn merge_presets_empty_existing_returns_bundled() {
        let bundled = vec![
            make_archetype("A", "Both", ArchetypeProvenance::Preset),
            make_archetype("B", "Both", ArchetypeProvenance::Preset),
        ];
        let merged = merge_presets(vec![], bundled);
        assert_eq!(merged.len(), 2);
    }

    #[test]
    fn merge_presets_empty_bundled_returns_existing() {
        let existing = vec![make_archetype("X", "Both", ArchetypeProvenance::Preset)];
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
            make_archetype("A", "In-Possession", ArchetypeProvenance::Preset),
            make_archetype("A", "Out-of-Possession", ArchetypeProvenance::Preset),
            make_archetype("B", "Both", ArchetypeProvenance::Preset),
        ];
        let bundled = vec![
            make_archetype("A", "In-Possession", ArchetypeProvenance::Preset),
            make_archetype("C", "Both", ArchetypeProvenance::Preset),
        ];
        let merged = merge_presets(existing, bundled);
        // A/In-Possession from existing dropped; A/Out-of-Possession kept; B kept
        // A/In-Possession and C from bundled added
        let keys: Vec<(String, String)> = merged
            .iter()
            .map(|a| (a.name.clone(), a.phase.clone()))
            .collect();
        assert_eq!(keys.len(), 4);
        assert!(keys.contains(&("A".into(), "Out-of-Possession".into())));
        assert!(keys.contains(&("B".into(), "Both".into())));
        assert!(keys.contains(&("A".into(), "In-Possession".into())));
        assert!(keys.contains(&("C".into(), "Both".into())));
    }

    #[test]
    fn merge_presets_bundled_appended_after_existing() {
        let existing = vec![make_archetype("old", "Both", ArchetypeProvenance::Preset)];
        let bundled = vec![make_archetype("new", "Both", ArchetypeProvenance::Preset)];
        let merged = merge_presets(existing, bundled);
        assert_eq!(merged[0].name, "old");
        assert_eq!(merged[1].name, "new");
    }
}
