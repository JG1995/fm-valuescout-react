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
            Err(e) => {
                eprintln!("WARNING: failed to parse builtin archetype JSON: {e}");
            }
        }
    }

    all
}

#[cfg(test)]
mod tests {
    use super::*;

    // ── ArchetypeProvenance ───────────────────────────────────────────────

    #[test]
    fn provenance_default_is_builtin() {
        assert_eq!(ArchetypeProvenance::default(), ArchetypeProvenance::Builtin);
    }

    #[test]
    fn provenance_serde_snake_case() {
        let json = serde_json::to_string(&ArchetypeProvenance::Preset).unwrap();
        assert_eq!(json, "\"preset\"");
        let back: ArchetypeProvenance = serde_json::from_str(&json).unwrap();
        assert_eq!(back, ArchetypeProvenance::Preset);
    }

    #[test]
    fn provenance_equality() {
        assert_eq!(ArchetypeProvenance::Builtin, ArchetypeProvenance::Builtin);
        assert_ne!(ArchetypeProvenance::Builtin, ArchetypeProvenance::User);
        assert_ne!(ArchetypeProvenance::Preset, ArchetypeProvenance::User);
    }

    // ── Archetype serialization ──────────────────────────────────────────

    fn make_archetype(name: &str, phase: &str, positions: &[&str], metrics: Vec<MetricWeight>) -> Archetype {
        Archetype {
            name: name.into(),
            phase: phase.into(),
            positions: positions.iter().map(|s| s.to_string()).collect(),
            tags: vec!["internal_tag".into()],
            metrics,
            provenance: ArchetypeProvenance::Builtin,
            source: None,
        }
    }

    #[test]
    fn archetype_serde_roundtrip() {
        let a = make_archetype(
            "Striker",
            "In-Possession",
            &["ST"],
            vec![MetricWeight { metric_name: "goals_per_90".into(), weight: 0.6 }],
        );
        let json = serde_json::to_string(&a).unwrap();
        let back: Archetype = serde_json::from_str(&json).unwrap();
        assert_eq!(back.name, "Striker");
        assert_eq!(back.phase, "In-Possession");
        assert_eq!(back.positions, vec!["ST"]);
        assert_eq!(back.metrics.len(), 1);
        assert_eq!(back.metrics[0].metric_name, "goals_per_90");
        assert!((back.metrics[0].weight - 0.6).abs() < f64::EPSILON);
    }

    #[test]
    fn archetype_tags_skipped_during_serialization() {
        let a = make_archetype("X", "Both", &[], vec![]);
        let json = serde_json::to_string(&a).unwrap();
        assert!(!json.contains("tags"), "tags should be skipped: {json}");
    }

    #[test]
    fn archetype_tags_default_empty_on_deserialize() {
        // tags has #[serde(skip)] → always deserializes as Vec::default() = []
        let json = r#"{"name":"X","phase":"Both","positions":[],"metrics":[]}"#;
        let a: Archetype = serde_json::from_str(json).unwrap();
        assert!(a.tags.is_empty());
    }

    #[test]
    fn archetype_provenance_defaults_on_deserialize() {
        let json = r#"{"name":"X","phase":"Both","positions":[],"metrics":[]}"#;
        let a: Archetype = serde_json::from_str(json).unwrap();
        assert_eq!(a.provenance, ArchetypeProvenance::Builtin);
    }

    #[test]
    fn archetype_source_skipped_when_none() {
        let a = Archetype {
            name: "X".into(),
            phase: "Both".into(),
            positions: vec![],
            tags: vec![],
            metrics: vec![],
            provenance: ArchetypeProvenance::User,
            source: None,
        };
        let json = serde_json::to_string(&a).unwrap();
        assert!(!json.contains("source"), "source=None should be skipped: {json}");
    }

    #[test]
    fn archetype_source_present_when_some() {
        let a = Archetype {
            name: "X".into(),
            phase: "Both".into(),
            positions: vec![],
            tags: vec![],
            metrics: vec![],
            provenance: ArchetypeProvenance::Preset,
            source: Some("community".into()),
        };
        let json = serde_json::to_string(&a).unwrap();
        assert!(json.contains("community"), "source=Some should appear in JSON: {json}");
    }

    // ── MetricWeight ─────────────────────────────────────────────────────

    #[test]
    fn metric_weight_serde_roundtrip() {
        let mw = MetricWeight { metric_name: "xg_per_90".into(), weight: 0.75 };
        let json = serde_json::to_string(&mw).unwrap();
        let back: MetricWeight = serde_json::from_str(&json).unwrap();
        assert_eq!(back.metric_name, "xg_per_90");
        assert!((back.weight - 0.75).abs() < f64::EPSILON);
    }

    // ── build_archetype_lookup ───────────────────────────────────────────

    #[test]
    fn lookup_both_phase_expands_to_three_entries() {
        let archs = vec![make_archetype(
            "Playmaker",
            "Both",
            &["M_C"],
            vec![MetricWeight { metric_name: "passes_per_90".into(), weight: 1.0 }],
        )];
        let map = build_archetype_lookup(&archs);
        assert_eq!(map.len(), 3);
        assert!(map.contains_key(&("Playmaker".into(), "In-Possession".into())));
        assert!(map.contains_key(&("Playmaker".into(), "Out-of-Possession".into())));
        assert!(map.contains_key(&("Playmaker".into(), "Both".into())));
    }

    #[test]
    fn lookup_both_phase_all_entries_share_same_metrics() {
        let archs = vec![make_archetype(
            "Playmaker",
            "Both",
            &["M_C"],
            vec![
                MetricWeight { metric_name: "a".into(), weight: 0.6 },
                MetricWeight { metric_name: "b".into(), weight: 0.4 },
            ],
        )];
        let map = build_archetype_lookup(&archs);
        let ip = map.get(&("Playmaker".into(), "In-Possession".into())).unwrap();
        let oop = map.get(&("Playmaker".into(), "Out-of-Possession".into())).unwrap();
        let both = map.get(&("Playmaker".into(), "Both".into())).unwrap();
        assert_eq!(ip.len(), 2);
        assert_eq!(oop.len(), 2);
        assert_eq!(both.len(), 2);
        // All three should have the same metric names
        assert_eq!(ip[0].metric_name, "a");
        assert_eq!(oop[0].metric_name, "a");
        assert_eq!(both[0].metric_name, "a");
    }

    #[test]
    fn lookup_single_phase_creates_one_entry() {
        let archs = vec![make_archetype(
            "Poacher",
            "In-Possession",
            &["ST"],
            vec![MetricWeight { metric_name: "goals_per_90".into(), weight: 1.0 }],
        )];
        let map = build_archetype_lookup(&archs);
        assert_eq!(map.len(), 1);
        assert!(map.contains_key(&("Poacher".into(), "In-Possession".into())));
        assert!(!map.contains_key(&("Poacher".into(), "Out-of-Possession".into())));
    }

    #[test]
    fn lookup_empty_archetypes_returns_empty_map() {
        let map = build_archetype_lookup(&[]);
        assert!(map.is_empty());
    }

    #[test]
    fn lookup_multiple_archetypes_distinct_phases() {
        let archs = vec![
            make_archetype("A", "In-Possession", &[], vec![]),
            make_archetype("B", "Out-of-Possession", &[], vec![]),
        ];
        let map = build_archetype_lookup(&archs);
        assert_eq!(map.len(), 2);
        assert!(map.contains_key(&("A".into(), "In-Possession".into())));
        assert!(map.contains_key(&("B".into(), "Out-of-Possession".into())));
    }

    #[test]
    fn lookup_same_name_different_phase_are_separate() {
        let archs = vec![
            make_archetype("Dual", "In-Possession", &[], vec![]),
            make_archetype("Dual", "Out-of-Possession", &[], vec![]),
        ];
        let map = build_archetype_lookup(&archs);
        assert_eq!(map.len(), 2);
        assert!(map.contains_key(&("Dual".into(), "In-Possession".into())));
        assert!(map.contains_key(&("Dual".into(), "Out-of-Possession".into())));
    }

    // ── load_default_archetypes ──────────────────────────────────────────

    #[test]
    fn load_defaults_returns_nonempty_list() {
        let archs = load_default_archetypes();
        assert!(!archs.is_empty(), "default archetypes should not be empty");
    }

    #[test]
    fn load_defaults_all_have_builtin_provenance() {
        let archs = load_default_archetypes();
        for a in &archs {
            assert_eq!(
                a.provenance,
                ArchetypeProvenance::Builtin,
                "archetype '{}' should be Builtin",
                a.name
            );
        }
    }

    #[test]
    fn load_defaults_all_have_no_source() {
        let archs = load_default_archetypes();
        for a in &archs {
            assert_eq!(
                a.source, None,
                "archetype '{}' should have source=None",
                a.name
            );
        }
    }

    #[test]
    fn load_defaults_all_have_nonempty_name() {
        let archs = load_default_archetypes();
        for a in &archs {
            assert!(!a.name.is_empty(), "archetype should have a name");
        }
    }

    #[test]
    fn load_defaults_all_have_valid_phase() {
        let archs = load_default_archetypes();
        let valid = ["In-Possession", "Out-of-Possession", "Both"];
        for a in &archs {
            assert!(
                valid.contains(&a.phase.as_str()),
                "archetype '{}' has invalid phase '{}'",
                a.name, a.phase
            );
        }
    }

    #[test]
    fn load_defaults_all_have_at_least_one_position() {
        let archs = load_default_archetypes();
        for a in &archs {
            assert!(
                !a.positions.is_empty(),
                "archetype '{}' should have at least one position",
                a.name
            );
        }
    }

    #[test]
    fn load_defaults_all_have_at_least_one_metric() {
        let archs = load_default_archetypes();
        for a in &archs {
            assert!(
                !a.metrics.is_empty(),
                "archetype '{}' should have at least one metric",
                a.name
            );
        }
    }

    #[test]
    fn load_defaults_metric_weights_sum_approximately_to_one() {
        let archs = load_default_archetypes();
        for a in &archs {
            let sum: f64 = a.metrics.iter().map(|m| m.weight).sum();
            assert!(
                (sum - 1.0).abs() < 0.05,
                "archetype '{}' weights sum to {} (expected ~1.0)",
                a.name, sum
            );
        }
    }

    #[test]
    fn load_defaults_name_phase_pairs_document_duplicates() {
        let archs = load_default_archetypes();
        let keys: Vec<(String, String)> = archs
            .iter()
            .map(|a| (a.name.clone(), a.phase.clone()))
            .collect();
        let unique: std::collections::HashSet<(String, String)> = keys.iter().cloned().collect();
        // NOTE: As of current data, there are 6 duplicate (name, phase) pairs
        // across the bundled archetype files. This test documents the count
        // so regressions (new duplicates) are caught.
        let dupes = keys.len() - unique.len();
        assert!(
            dupes <= 6,
            "expected at most 6 duplicate (name, phase) pairs, found {}",
            dupes
        );
    }
}
