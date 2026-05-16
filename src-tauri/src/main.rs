// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;

use fm_valuescout::archetype::persistence as custom_archetypes;
use fm_valuescout::metric::model as custom_metrics;
use fm_valuescout::archetype::persistence as preset_archetypes;
use fm_valuescout::metric::persistence as preset_metrics;
use fm_valuescout::state::AppState;

fn main() {
    fm_valuescout::analysis::league::init();

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let customs = custom_archetypes::load_custom_archetypes(&app.handle());
            let saved_metrics = custom_metrics::load(&app.handle());
            let preset_archs = preset_archetypes::seed(&app.handle());
            let preset_metrics = preset_metrics::seed(&app.handle());
            let app_state = AppState::new();
            app_state
                .archetypes
                .write()
                .map_err(|e| format!("State lock error: {e}"))?
                .extend(customs);
            app_state
                .archetypes
                .write()
                .map_err(|e| format!("State lock error: {e}"))?
                .extend(preset_archs);
            app_state
                .custom_metrics
                .write()
                .map_err(|e| format!("State lock error: {e}"))?
                .extend(saved_metrics);
            app_state
                .custom_metrics
                .write()
                .map_err(|e| format!("State lock error: {e}"))?
                .extend(preset_metrics);
            app.manage(app_state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            fm_valuescout::commands::import::import_csv,
            fm_valuescout::commands::import::recompute_derived,
            fm_valuescout::commands::data_status::get_data_status,
            fm_valuescout::commands::scores::get_role_scores,
            fm_valuescout::commands::scores::get_dual_role_scores,
            fm_valuescout::commands::archetypes::get_archetypes,
            fm_valuescout::commands::archetypes::save_custom_archetype,
            fm_valuescout::commands::archetypes::delete_custom_archetype,
            fm_valuescout::commands::archetypes::delete_archetype,
            fm_valuescout::commands::archetypes::restore_preset_archetypes,
            fm_valuescout::commands::archetypes::get_available_metrics,
            fm_valuescout::commands::custom_metrics::get_custom_metrics,
            fm_valuescout::commands::custom_metrics::save_custom_metric,
            fm_valuescout::commands::custom_metrics::delete_custom_metric,
            fm_valuescout::commands::custom_metrics::restore_preset_metrics,
            fm_valuescout::commands::profile::get_player_profile,
            fm_valuescout::commands::tactics::get_tactics,
            fm_valuescout::commands::tactics::save_tactic,
            fm_valuescout::commands::tactics::delete_tactic,
            fm_valuescout::commands::tactics::resolve_pitch_position_cmd,
            fm_valuescout::commands::tactics::get_archetypes_for_position,
            fm_valuescout::commands::squad_config::get_squad_config,
            fm_valuescout::commands::squad_config::set_squad_tactic,
            fm_valuescout::commands::lineup::optimize_lineup,
            fm_valuescout::commands::lineup_data::save_starting_xi,
            fm_valuescout::commands::lineup_data::load_starting_xi,
            fm_valuescout::commands::lineup_data::delete_starting_xi,
            fm_valuescout::commands::recruitment::get_recruitment_gaps,
            fm_valuescout::commands::tactical_fit::get_player_tactical_fit,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
