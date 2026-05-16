use serde::Deserialize;
use std::collections::HashMap;
use std::sync::OnceLock;

#[derive(Deserialize)]
struct LeagueDef {
    strength: f64,
    aliases: Vec<String>,
}

#[derive(Deserialize)]
struct LeagueData {
    fallback: f64,
    leagues: HashMap<String, LeagueDef>,
}

struct LeagueState {
    strength_map: HashMap<String, f64>,
    fallback: f64,
}

static STATE: OnceLock<LeagueState> = OnceLock::new();

pub fn init() {
    let data: LeagueData =
        serde_json::from_str(include_str!("../../league_strength.json"))
            .expect("Failed to parse league_strength.json");

    let mut strength_map = HashMap::new();
    for (canonical, def) in &data.leagues {
        strength_map.insert(canonical.clone(), def.strength);
        for alias in &def.aliases {
            strength_map.insert(alias.clone(), def.strength);
        }
    }

    STATE
        .set(LeagueState {
            strength_map,
            fallback: data.fallback,
        })
        .ok()
        .expect("league_strength already initialized");
}

pub fn multiplier(division: &str) -> f64 {
    let state = STATE.get().expect("league_strength not initialized");
    if division.is_empty() {
        return state.fallback / 100.0;
    }
    state
        .strength_map
        .get(division)
        .copied()
        .unwrap_or(state.fallback)
        / 100.0
}
