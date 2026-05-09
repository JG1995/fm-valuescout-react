use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Archetype {
    pub name: String,
    pub position_group: String,
    pub phase: String,
    pub positions: Vec<String>,
    #[serde(skip)]
    pub tags: Vec<String>,
    pub metrics: Vec<MetricWeight>,
    #[serde(default)]
    pub is_custom: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MetricWeight {
    pub metric_name: String,
    pub weight: f64,
}

pub fn load_default_archetypes() -> Vec<Archetype> {
    let mut all = Vec::new();

    let sources: &[&str] = &[
        include_str!("../archetypes/goalkeepers.json"),
        include_str!("../archetypes/central-defenders.json"),
        include_str!("../archetypes/full-backs.json"),
        include_str!("../archetypes/wing-backs.json"),
        include_str!("../archetypes/defensive-mid.json"),
        include_str!("../archetypes/central-midfielders.json"),
        include_str!("../archetypes/attacking-midfielders.json"),
        include_str!("../archetypes/wide-midfielders.json"),
        include_str!("../archetypes/wingers.json"),
        include_str!("../archetypes/strikers.json"),
    ];

    for json in sources {
        match serde_json::from_str::<Vec<Archetype>>(json) {
            Ok(archs) => all.extend(archs),
            Err(e) => panic!("failed to parse archetype JSON: {e}"),
        }
    }

    all
}
