use tauri::{AppHandle, State};

use crate::archetype_loader::Archetype;
use crate::state::AppState;
use crate::tactics::{self, Tactic};

#[tauri::command]
pub fn get_tactics(app: AppHandle) -> Result<Vec<Tactic>, String> {
    Ok(tactics::load_tactics(&app))
}

#[tauri::command]
pub fn save_tactic(
    app: AppHandle,
    state: State<'_, AppState>,
    mut tactic: Tactic,
) -> Result<Tactic, String> {
    if tactic.name.trim().is_empty() {
        return Err("Tactic name cannot be empty".into());
    }
    if tactic.nodes.is_empty() {
        return Err("A tactic must have at least one player node".into());
    }

    for node in &mut tactic.nodes {
        node.in_possession.resolved_position =
            tactics::resolve_pitch_position(node.in_possession.x, node.in_possession.y);
        node.out_of_possession.resolved_position =
            tactics::resolve_pitch_position(node.out_of_possession.x, node.out_of_possession.y);
    }

    let archetypes = state
        .archetypes
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .clone();

    for node in &tactic.nodes {
        for (label, pd) in [
            ("in-possession", &node.in_possession),
            ("out-of-possession", &node.out_of_possession),
        ] {
            if let Some(ref arch_ref) = pd.assigned_archetype {
                let found = archetypes.iter().any(|a| {
                    a.name == arch_ref.name
                        && (a.phase == arch_ref.phase || a.phase == "Both")
                        && a.positions.contains(&pd.resolved_position)
                });
                if !found {
                    eprintln!(
                        "Warning: archetype '{}' ({}) is not valid for position '{}' ({}) in tactic '{}'",
                        arch_ref.name, arch_ref.phase, pd.resolved_position, label, tactic.name
                    );
                }
            }
        }
    }

    let now = chrono_now();
    if tactic.created_at.is_empty() {
        tactic.created_at = now.clone();
    }
    tactic.updated_at = now;

    let mut all = tactics::load_tactics(&app);
    all.retain(|t| t.id != tactic.id);
    all.push(tactic.clone());
    tactics::save_tactics(&app, &all)?;

    Ok(tactic)
}

#[tauri::command]
pub fn delete_tactic(app: AppHandle, id: String) -> Result<(), String> {
    let mut all = tactics::load_tactics(&app);
    let before = all.len();
    all.retain(|t| t.id != id);
    if all.len() == before {
        return Err(format!("Tactic '{}' not found", id));
    }
    tactics::save_tactics(&app, &all)?;
    Ok(())
}

#[tauri::command]
pub fn resolve_pitch_position_cmd(x: f64, y: f64) -> String {
    tactics::resolve_pitch_position(x, y)
}

#[tauri::command]
pub fn get_archetypes_for_position(
    state: State<'_, AppState>,
    position: String,
) -> Result<Vec<Archetype>, String> {
    let all = state
        .archetypes
        .read()
        .map_err(|e| format!("State lock error: {e}"))?;

    let filtered: Vec<Archetype> = all
        .iter()
        .filter(|a| a.positions.contains(&position))
        .cloned()
        .collect();

    Ok(filtered)
}

fn chrono_now() -> String {
    use std::time::SystemTime;
    let dur = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap_or_default();
    format!("{}", dur.as_secs())
}
