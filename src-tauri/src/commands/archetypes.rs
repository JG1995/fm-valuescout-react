use tauri::State;

use crate::archetype_loader::{Archetype, ArchetypeProvenance, MetricWeight};
use crate::custom_archetypes;
use crate::preset_archetypes;
use crate::state::AppState;

#[tauri::command]
pub fn get_archetypes(state: State<AppState>) -> Result<Vec<Archetype>, String> {
    state
        .archetypes
        .read()
        .map_err(|e| format!("State lock error: {e}"))
        .map(|g| g.clone())
}

#[tauri::command]
pub fn get_available_metrics(state: State<AppState>) -> Vec<String> {
    let cm_guard = state.custom_metrics.read().ok();
    let custom_names: Vec<String> = cm_guard
        .map(|g| g.iter().map(|cm| cm.name.clone()).collect())
        .unwrap_or_default();
    let mut metrics = builtin_metric_names();
    metrics.extend(custom_names);
    metrics.sort();
    metrics.dedup();
    metrics
}

pub(crate) fn builtin_metric_names() -> Vec<String> {
    let schema = crate::schema::player_schema();
    let skip: &[&str] = &[
        "uid", "name", "nation", "second_nation", "club", "division",
        "positions", "positions_list", "age", "height",
        "left_foot", "right_foot", "current_ability", "potential_ability",
        "transfer_value", "wage", "contract_expiry",
        "appearances_start", "appearances_sub", "minutes", "source",
    ];
    schema
        .fields()
        .iter()
        .filter(|f| !skip.contains(&f.name().as_str()))
        .map(|f| f.name().to_string())
        .collect()
}

fn validate_metrics_exist(metrics: &[MetricWeight], state: &State<AppState>) -> Result<(), String> {
    let available = get_available_metrics(state.clone());
    for m in metrics {
        if !available.contains(&m.metric_name) {
            return Err(format!("Unknown metric: '{}'", m.metric_name));
        }
        if m.weight <= 0.0 {
            return Err(format!(
                "Metric '{}' weight must be positive, got {}",
                m.metric_name, m.weight
            ));
        }
    }
    Ok(())
}

fn find_archetype_provenance(
    state: &State<AppState>,
    name: &str,
    phase: &str,
) -> Option<ArchetypeProvenance> {
    state
        .archetypes
        .read()
        .ok()
        .and_then(|g| {
            g.iter()
                .find(|a| a.name == name && (a.phase == phase || a.phase == "Both"))
                .map(|a| a.provenance.clone())
        })
}

#[tauri::command]
pub fn save_custom_archetype(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    archetype: Archetype,
) -> Result<(), String> {
    if archetype.name.trim().is_empty() {
        return Err("Archetype name cannot be empty".to_string());
    }
    if archetype.metrics.is_empty() {
        return Err("Archetype must have at least one metric".to_string());
    }
    validate_metrics_exist(&archetype.metrics, &state)?;

    if archetype.phase == "Both" {
        let arch_guard = state
            .archetypes
            .read()
            .map_err(|e| format!("State lock error: {e}"))?;
        for existing_phase in &["In-Possession", "Out-of-Possession"] {
            if arch_guard.iter().any(|a| {
                a.name == archetype.name
                    && (a.phase == *existing_phase || a.phase == "Both")
                    && !(a.provenance == ArchetypeProvenance::User
                        && a.name == archetype.name
                        && a.phase == archetype.phase)
            }) {
                return Err(format!(
                    "An archetype named '{}' already exists for phase {}. Choose a different name.",
                    archetype.name, existing_phase
                ));
            }
        }
    }

    {
        let mut arch_guard = state
            .archetypes
            .write()
            .map_err(|e| format!("State lock error: {e}"))?;

        arch_guard.retain(|a| {
            !(a.provenance == ArchetypeProvenance::User
                && a.name == archetype.name
                && a.phase == archetype.phase)
        });
    }

    let mut archetype = archetype;
    archetype.provenance = ArchetypeProvenance::User;
    archetype.source = None;

    {
        let arch_guard = state
            .archetypes
            .read()
            .map_err(|e| format!("State lock error: {e}"))?;

        let customs: Vec<Archetype> = arch_guard
            .iter()
            .filter(|a| a.provenance == ArchetypeProvenance::User)
            .chain(std::iter::once(&archetype))
            .cloned()
            .collect();
        custom_archetypes::save_custom_archetypes(&app, &customs)?;
    }

    state
        .archetypes
        .write()
        .map_err(|e| format!("State lock error: {e}"))?
        .push(archetype);
    Ok(())
}

#[tauri::command]
pub fn delete_archetype(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    name: String,
    phase: String,
) -> Result<(), String> {
    let provenance = find_archetype_provenance(&state, &name, &phase).ok_or_else(|| {
        format!("Archetype '{}' ({}) not found", name, phase)
    })?;

    if provenance == ArchetypeProvenance::Builtin {
        return Err("Built-in archetypes cannot be deleted".to_string());
    }

    let archs = &state.archetypes;
    let before = archs
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .len();

    archs
        .write()
        .map_err(|e| format!("State lock error: {e}"))?
        .retain(|a| !(a.name == name && (a.phase == phase || a.phase == "Both")));

    if archs
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .len() == before
    {
        return Err(format!(
            "Archetype '{}' ({}) not found",
            name, phase
        ));
    }

    match provenance {
        ArchetypeProvenance::User => {
            let customs: Vec<Archetype> = archs
                .read()
                .map_err(|e| format!("State lock error: {e}"))?
                .iter()
                .filter(|a| a.provenance == ArchetypeProvenance::User)
                .cloned()
                .collect();
            if customs.is_empty() {
                custom_archetypes::delete_custom_archetypes_file(&app)?;
            } else {
                custom_archetypes::save_custom_archetypes(&app, &customs)?;
            }
        }
        ArchetypeProvenance::Preset => {
            let presets: Vec<Archetype> = archs
                .read()
                .map_err(|e| format!("State lock error: {e}"))?
                .iter()
                .filter(|a| a.provenance == ArchetypeProvenance::Preset)
                .cloned()
                .collect();
            if presets.is_empty() {
                preset_archetypes::delete_file(&app)?;
            } else {
                preset_archetypes::save(&app, &presets)?;
            }
        }
        ArchetypeProvenance::Builtin => unreachable!(),
    }

    Ok(())
}

#[tauri::command]
pub fn restore_preset_archetypes(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
) -> Result<Vec<Archetype>, String> {
    let seeded = preset_archetypes::seed(&app);

    {
        let mut arch_guard = state
            .archetypes
            .write()
            .map_err(|e| format!("State lock error: {e}"))?;

        arch_guard.retain(|a| a.provenance != ArchetypeProvenance::Preset);

        let existing_keys: Vec<(String, String)> = arch_guard
            .iter()
            .map(|a| (a.name.clone(), a.phase.clone()))
            .collect();

        for a in &seeded {
            let key = (a.name.clone(), a.phase.clone());
            if !existing_keys.contains(&key) {
                arch_guard.push(a.clone());
            }
        }
    }

    get_archetypes(state)
}

/// Legacy command kept for backward compat with older frontend builds.
/// Delegates to `delete_archetype`.
#[tauri::command]
pub fn delete_custom_archetype(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    name: String,
    phase: String,
) -> Result<(), String> {
    delete_archetype(app, state, name, phase)
}
