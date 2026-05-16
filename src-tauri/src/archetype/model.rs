use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum ArchetypeProvenance {
    Builtin,
    Preset,
    User,
}

impl Default for ArchetypeProvenance {
    fn default() -> Self {
        Self::Builtin
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Archetype {
    pub name: String,
    pub phase: String,
    pub positions: Vec<String>,
    #[serde(skip)]
    pub tags: Vec<String>,
    pub metrics: Vec<MetricWeight>,
    #[serde(default)]
    pub provenance: ArchetypeProvenance,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MetricWeight {
    pub metric_name: String,
    pub weight: f64,
}

pub fn build_archetype_lookup(archetypes: &[Archetype]) -> HashMap<(String, String), Vec<MetricWeight>> {
    let mut map = HashMap::new();
    for a in archetypes {
        if a.phase == "Both" {
            let metrics = a.metrics.clone();
            map.insert((a.name.clone(), "In-Possession".to_string()), metrics.clone());
            map.insert((a.name.clone(), "Out-of-Possession".to_string()), metrics.clone());
            map.insert((a.name.clone(), "Both".to_string()), metrics);
        } else {
            map.insert((a.name.clone(), a.phase.clone()), a.metrics.clone());
        }
    }
    map
}

pub fn load_default_archetypes() -> Vec<Archetype> {
    let mut all = Vec::new();

    let sources: &[&str] = &[
        include_str!("../../archetypes/goalkeepers.json"),
        include_str!("../../archetypes/central-defenders.json"),
        include_str!("../../archetypes/full-backs.json"),
        include_str!("../../archetypes/wing-backs.json"),
        include_str!("../../archetypes/defensive-mid.json"),
        include_str!("../../archetypes/central-midfielders.json"),
        include_str!("../../archetypes/attacking-midfielders.json"),
        include_str!("../../archetypes/wide-midfielders.json"),
        include_str!("../../archetypes/wingers.json"),
        include_str!("../../archetypes/strikers.json"),
    ];

    for json in sources {
        match serde_json::from_str::<Vec<Archetype>>(json) {
            Ok(archs) => {
                for mut a in archs {
                    a.provenance = ArchetypeProvenance::Builtin;
                    a.source = None;
                    all.push(a);
                }
            }
            Err(e) => panic!("failed to parse archetype JSON: {e}"),
        }
    }

    all
}
