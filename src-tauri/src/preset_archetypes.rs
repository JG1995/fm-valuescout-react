use crate::archetype_persistence;

pub use archetype_persistence::{
    delete_preset_file, load_preset_archetypes, save_preset_archetypes, seed_preset_archetypes,
};

pub fn seed(app: &tauri::AppHandle) -> Vec<crate::archetype_loader::Archetype> {
    seed_preset_archetypes(app)
}

pub fn load(app: &tauri::AppHandle) -> Vec<crate::archetype_loader::Archetype> {
    load_preset_archetypes(app)
}

pub fn save(
    app: &tauri::AppHandle,
    archetypes: &[crate::archetype_loader::Archetype],
) -> Result<(), String> {
    save_preset_archetypes(app, archetypes)
}

pub fn delete_file(app: &tauri::AppHandle) -> Result<(), String> {
    delete_preset_file(app)
}
