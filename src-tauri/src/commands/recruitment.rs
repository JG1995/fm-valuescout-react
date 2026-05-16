use tauri::{AppHandle, State};

use crate::squad::recruitment::{self, CacheKey, CachedGaps, RecruitmentGap};
use crate::state::AppState;

#[tauri::command]
pub fn get_recruitment_gaps(
    app: AppHandle,
    state: State<'_, AppState>,
    tactic_id: String,
) -> Result<Vec<RecruitmentGap>, String> {
    let guard = state
        .players
        .read()
        .map_err(|e| format!("State lock error: {e}"))?;
    let data = guard.as_ref().ok_or("No data imported")?;

    let archetypes = state
        .archetypes
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .clone();

    let custom_metrics = state
        .custom_metrics
        .read()
        .map_err(|e| format!("State lock error: {e}"))?
        .clone();

    let tactics_list = crate::squad::tactic::load_tactics(&app);
    let tactic = tactics_list
        .iter()
        .find(|t| t.id == tactic_id)
        .ok_or_else(|| "Tactic not found".to_string())?
        .clone();

    let lineup = crate::squad::lineup::load(&app, &tactic_id);
    let lineup_updated = lineup.as_ref().map(|l| l.updated_at.clone());
    let import_gen = state.current_import_generation();

    let cache_key = CacheKey {
        tactic_updated_at: tactic.updated_at.clone(),
        lineup_updated_at: lineup_updated,
        import_generation: import_gen,
    };

    {
        let cache = state
            .recruitment_cache
            .read()
            .map_err(|e| format!("Cache lock error: {e}"))?;
        if let Some(cached) = cache.get(&tactic_id) {
            if cached.key.tactic_updated_at == cache_key.tactic_updated_at
                && cached.key.lineup_updated_at == cache_key.lineup_updated_at
                && cached.key.import_generation == cache_key.import_generation
            {
                return Ok(cached.gaps.clone());
            }
        }
    }

    let gaps = recruitment::compute_recruitment_gaps(data, &tactic, &archetypes, &custom_metrics, lineup.as_ref());

    let cached = CachedGaps {
        key: cache_key,
        gaps: gaps.clone(),
    };

    {
        let mut cache = state
            .recruitment_cache
            .write()
            .map_err(|e| format!("Cache lock error: {e}"))?;
        cache.insert(tactic_id, cached);
    }

    Ok(gaps)
}
