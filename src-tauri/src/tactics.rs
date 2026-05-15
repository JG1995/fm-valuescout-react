use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::Manager;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Tactic {
    pub id: String,
    pub name: String,
    pub nodes: Vec<FormationNode>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PhaseData {
    pub x: f64,
    pub y: f64,
    pub resolved_position: String,
    pub assigned_archetype: Option<ArchetypeRef>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FormationNode {
    pub id: String,
    pub in_possession: PhaseData,
    pub out_of_possession: PhaseData,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ArchetypeRef {
    pub name: String,
    pub phase: String,
}

pub const ALL_POSITIONS: &[&str] = &[
    "GK",
    "D_R",
    "D_C",
    "D_L",
    "WB_R",
    "WB_L",
    "DM",
    "M_C",
    "M_L",
    "M_R",
    "AM_C",
    "AM_L",
    "AM_R",
    "ST",
];

pub fn resolve_pitch_position(x: f64, y: f64) -> String {
    let x = x.max(0.0).min(100.0);
    let y = y.max(0.0).min(100.0);

    if y < 15.0 {
        if x < 30.0 {
            return "AM_L".into();
        }
        if x < 70.0 {
            return "ST".into();
        }
        return "AM_R".into();
    }
    if y < 35.0 {
        if x < 30.0 {
            return "AM_L".into();
        }
        if x < 70.0 {
            return "AM_C".into();
        }
        return "AM_R".into();
    }
    if y < 55.0 {
        if x < 30.0 {
            return "M_L".into();
        }
        if x < 70.0 {
            return "M_C".into();
        }
        return "M_R".into();
    }
    if y < 75.0 {
        if x < 30.0 {
            return "WB_L".into();
        }
        if x < 70.0 {
            return "DM".into();
        }
        return "WB_R".into();
    }
    if y < 90.0 {
        if x < 30.0 {
            return "D_L".into();
        }
        if x < 70.0 {
            return "D_C".into();
        }
        return "D_R".into();
    }
    "GK".into()
}

pub fn is_archetype_valid_for_position(
    archetype: &crate::archetype_loader::Archetype,
    position: &str,
) -> bool {
    archetype.positions.iter().any(|p| p == position)
}

fn tactics_path(app_handle: &tauri::AppHandle) -> Result<PathBuf, String> {
    app_handle
        .path()
        .app_data_dir()
        .map(|p| p.join("tactics.json"))
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))
}

pub fn load_tactics(app_handle: &tauri::AppHandle) -> Vec<Tactic> {
    let path = match tactics_path(app_handle) {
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
    serde_json::from_str(&json).unwrap_or_default()
}

pub fn save_tactics(
    app_handle: &tauri::AppHandle,
    tactics: &[Tactic],
) -> Result<(), String> {
    let path = tactics_path(app_handle)?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create app data dir: {e}"))?;
    }
    let json = serde_json::to_string_pretty(tactics)
        .map_err(|e| format!("Failed to serialize tactics: {e}"))?;
    std::fs::write(&path, json.as_bytes())
        .map_err(|e| format!("Failed to write tactics file: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_resolve_striker() {
        assert_eq!(resolve_pitch_position(50.0, 5.0), "ST");
        assert_eq!(resolve_pitch_position(37.0, 10.0), "ST");
        assert_eq!(resolve_pitch_position(63.0, 14.0), "ST");
    }

    #[test]
    fn test_resolve_attacking_midfield() {
        assert_eq!(resolve_pitch_position(15.0, 20.0), "AM_L");
        assert_eq!(resolve_pitch_position(50.0, 25.0), "AM_C");
        assert_eq!(resolve_pitch_position(85.0, 30.0), "AM_R");
    }

    #[test]
    fn test_resolve_am_extended_to_byline() {
        assert_eq!(resolve_pitch_position(15.0, 5.0), "AM_L");
        assert_eq!(resolve_pitch_position(85.0, 10.0), "AM_R");
        assert_eq!(resolve_pitch_position(50.0, 5.0), "ST");
    }

    #[test]
    fn test_resolve_midfield() {
        assert_eq!(resolve_pitch_position(15.0, 40.0), "M_L");
        assert_eq!(resolve_pitch_position(50.0, 45.0), "M_C");
        assert_eq!(resolve_pitch_position(85.0, 50.0), "M_R");
    }

    #[test]
    fn test_resolve_defensive_mid() {
        assert_eq!(resolve_pitch_position(15.0, 60.0), "WB_L");
        assert_eq!(resolve_pitch_position(50.0, 60.0), "DM");
        assert_eq!(resolve_pitch_position(85.0, 65.0), "WB_R");
    }

    #[test]
    fn test_resolve_defenders() {
        assert_eq!(resolve_pitch_position(10.0, 80.0), "D_L");
        assert_eq!(resolve_pitch_position(25.0, 85.0), "D_L");
        assert_eq!(resolve_pitch_position(50.0, 80.0), "D_C");
        assert_eq!(resolve_pitch_position(75.0, 85.0), "D_R");
        assert_eq!(resolve_pitch_position(90.0, 80.0), "D_R");
    }

    #[test]
    fn test_resolve_goalkeeper() {
        assert_eq!(resolve_pitch_position(50.0, 95.0), "GK");
        assert_eq!(resolve_pitch_position(10.0, 92.0), "GK");
    }

    #[test]
    fn test_clamp_out_of_bounds() {
        assert_eq!(resolve_pitch_position(-10.0, -5.0), "AM_L");
        assert_eq!(resolve_pitch_position(150.0, 200.0), "GK");
    }

    #[test]
    fn test_resolve_boundaries() {
        assert_eq!(resolve_pitch_position(50.0, 15.0), "AM_C");
        assert_eq!(resolve_pitch_position(50.0, 35.0), "M_C");
        assert_eq!(resolve_pitch_position(50.0, 55.0), "DM");
        assert_eq!(resolve_pitch_position(50.0, 75.0), "D_C");
        assert_eq!(resolve_pitch_position(50.0, 90.0), "GK");
    }
}
