// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;

use fm_valuescout::analysis::percentile::{compute_percentiles, compute_percentiles_by_position, DEFAULT_INVERT_COLUMNS};
use fm_valuescout::analysis::scoring::compute_all_archetype_scores;
use fm_valuescout::archetype::persistence as custom_archetypes;
use fm_valuescout::metric::model as custom_metrics;
use fm_valuescout::metric::model::compute_derived_metrics;
use fm_valuescout::archetype::persistence as preset_archetypes;
use fm_valuescout::metric::persistence as preset_metrics;
use fm_valuescout::persistence;
use fm_valuescout::state::{AppState, PrecomputedData};

fn main() {
    fm_valuescout::analysis::league::init();

    tauri::Builder::default()

        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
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

            let all_archetypes: Vec<_> = app_state.archetypes.read().map_err(|e| format!("State lock error: {e}"))?.clone();
            let all_metrics: Vec<_> = app_state.custom_metrics.read().map_err(|e| format!("State lock error: {e}"))?.clone();

            if let Ok(data_path) = persistence::app_data_path(&app.handle(), "player_data.arrow") {
                if let Ok(Some(raw)) = persistence::load_record_batch(&data_path) {
                    let percentiles_all = compute_percentiles(&raw, &raw, DEFAULT_INVERT_COLUMNS);
                    let percentiles_all = compute_derived_metrics(&percentiles_all, &all_metrics)
                        .map_err(|e| format!("Startup derived metrics: {e}"))?;

                    let mut percentiles_by_position = compute_percentiles_by_position(&raw, DEFAULT_INVERT_COLUMNS);
                    let pos_keys: Vec<String> = percentiles_by_position.keys().cloned().collect();
                    for pos in pos_keys {
                        if let Some(batch) = percentiles_by_position.remove(&pos) {
                            let enriched = compute_derived_metrics(&batch, &all_metrics)
                                .map_err(|e| format!("Startup derived metrics for {pos}: {e}"))?;
                            percentiles_by_position.insert(pos, enriched);
                        }
                    }

                    let archetype_scores = compute_all_archetype_scores(&raw, &percentiles_all, &all_archetypes)
                        .map_err(|e| format!("Startup archetype scoring: {e}"))?;

                    let data = PrecomputedData {
                        raw,
                        percentiles_all,
                        percentiles_by_position,
                        archetype_scores,
                    };

                    *app_state
                        .players
                        .write()
                        .map_err(|e| format!("State lock error: {e}"))? = Some(std::sync::Arc::new(data));
                }
            }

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
            fm_valuescout::commands::update::check_for_updates,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
