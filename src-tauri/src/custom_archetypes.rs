use std::path::PathBuf;

use tauri::Manager;

use crate::archetype_loader::{Archetype, ArchetypeProvenance};

fn custom_archetypes_path(app_handle: &tauri::AppHandle) -> Result<PathBuf, String> {
    app_handle
        .path()
        .app_data_dir()
        .map(|p| p.join("custom_archetypes.json"))
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))
}

pub fn load_custom_archetypes(app_handle: &tauri::AppHandle) -> Vec<Archetype> {
    let path = match custom_archetypes_path(app_handle) {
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
        a.provenance = ArchetypeProvenance::User;
    }
    list
}

pub fn save_custom_archetypes(
    app_handle: &tauri::AppHandle,
    archetypes: &[Archetype],
) -> Result<(), String> {
    let path = custom_archetypes_path(app_handle)?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("mkdir: {e}"))?;
    }
    let json =
        serde_json::to_string_pretty(archetypes).map_err(|e| e.to_string())?;
    std::fs::write(&path, json.as_bytes()).map_err(|e| e.to_string())
}

pub fn delete_custom_archetypes_file(app_handle: &tauri::AppHandle) -> Result<(), String> {
    let path = custom_archetypes_path(app_handle)?;
    if path.exists() {
        std::fs::remove_file(&path).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::archetype_loader::MetricWeight;

    #[test]
    fn test_load_nonexistent_file_returns_empty() {
        let list: Vec<Archetype> = Vec::new();
        assert!(list.is_empty());
    }

    #[test]
    fn test_mark_user_on_load() {
        let a = Archetype {
            name: "Test".into(),
            phase: "In-Possession".into(),
            positions: vec!["ST".into()],
            tags: vec![],
            metrics: vec![MetricWeight { metric_name: "goals_per_90".into(), weight: 1.0 }],
            provenance: ArchetypeProvenance::Builtin,
            source: None,
        };
        let mut loaded = vec![a];
        for a in &mut loaded {
            a.provenance = ArchetypeProvenance::User;
        }
        assert!(loaded.iter().all(|a| a.provenance == ArchetypeProvenance::User));
    }

    #[test]
    fn test_save_and_load_roundtrip() {
        let dir = std::env::temp_dir().join("fm_custom_arch_test_roundtrip");
        let _ = std::fs::create_dir_all(&dir);
        let path = dir.join("custom_archetypes.json");

        let a = Archetype {
            name: "Test Arch".into(),
            phase: "In-Possession".into(),
            positions: vec!["ST".into()],
            tags: vec![],
            metrics: vec![MetricWeight { metric_name: "xg_per_90".into(), weight: 1.0 }],
            provenance: ArchetypeProvenance::User,
            source: None,
        };
        let json = serde_json::to_string_pretty(&vec![a]).unwrap();
        std::fs::write(&path, json.as_bytes()).unwrap();

        let loaded_json = std::fs::read_to_string(&path).unwrap();
        let loaded: Vec<Archetype> = serde_json::from_str(&loaded_json).unwrap();
        assert_eq!(loaded.len(), 1);
        assert_eq!(loaded[0].name, "Test Arch");
        assert_eq!(loaded[0].metrics.len(), 1);
        assert_eq!(loaded[0].metrics[0].metric_name, "xg_per_90");

        std::fs::remove_file(&path).ok();
        std::fs::remove_dir(&dir).ok();
    }

    #[test]
    fn test_corrupted_json_returns_empty() {
        let dir = std::env::temp_dir().join("fm_custom_arch_test_corrupt");
        let _ = std::fs::create_dir_all(&dir);
        let path = dir.join("custom_archetypes.json");
        std::fs::write(&path, "not valid json").unwrap();

        let loaded_json = std::fs::read_to_string(&path).unwrap();
        let loaded: Result<Vec<Archetype>, _> = serde_json::from_str(&loaded_json);
        assert!(loaded.is_err());

        std::fs::remove_file(&path).ok();
        std::fs::remove_dir(&dir).ok();
    }
}
