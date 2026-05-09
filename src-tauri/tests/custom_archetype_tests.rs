use arrow::array::Int64Array;
use arrow::record_batch::RecordBatch;
use fm_valuescout::archetype_loader::{Archetype, MetricWeight, load_default_archetypes};
use fm_valuescout::ingest::ingest_csv;
use fm_valuescout::percentile::{compute_percentiles, DEFAULT_INVERT_COLUMNS};
use fm_valuescout::scoring::{
    compute_all_archetype_scores, compute_cost_pct_array, compute_quality_score,
    compute_value_score,
};
use fm_valuescout::schema::player_schema;

const CSV_PATH: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../docs/notes/test-files/Test_CSV_2026_04_29.csv"
);

fn load_batch() -> RecordBatch {
    ingest_csv(CSV_PATH).expect("test CSV should load")
}

fn load_percentiles() -> RecordBatch {
    let raw = load_batch();
    compute_percentiles(&raw, &raw, DEFAULT_INVERT_COLUMNS)
}

fn archetype_key(a: &Archetype) -> (String, String, String) {
    (a.name.clone(), a.phase.clone(), a.position_group.clone())
}

// ── Default archetype checks ───────────────────────────────────────────

#[test]
fn test_default_archetypes_are_not_custom() {
    let archs = load_default_archetypes();
    assert!(!archs.is_empty());
    assert!(
        archs.iter().all(|a| !a.is_custom),
        "all default archetypes should have is_custom = false"
    );
}

#[test]
fn test_default_archetypes_deserialize_without_is_custom() {
    let json = r#"{
        "name": "Test",
        "position_group": "Striker",
        "phase": "In-Possession",
        "positions": ["ST"],
        "tags": [],
        "metrics": [{"metric_name": "goals_per_90", "weight": 1.0}]
    }"#;
    let arch: Archetype = serde_json::from_str(json).unwrap();
    assert!(!arch.is_custom, "missing is_custom should default to false");
}

// ── Eager precomputation filtering ─────────────────────────────────────

#[test]
fn test_eager_precomputation_skips_custom_archetypes() {
    let raw = load_batch();
    let pct = load_percentiles();
    let mut archetypes = load_default_archetypes();

    // Add a custom archetype alongside the defaults
    let custom = Archetype {
        name: "xG Hunter".into(),
        position_group: "Striker".into(),
        phase: "In-Possession".into(),
        positions: vec!["ST".into()],
        tags: vec![],
        metrics: vec![MetricWeight {
            metric_name: "xg_per_90".into(),
            weight: 1.0,
        }],
        is_custom: true,
    };
    archetypes.push(custom);

    let map = compute_all_archetype_scores(&raw, &pct, &archetypes);

    // The custom archetype should NOT appear in the precomputed map
    let custom_key = (
        "xG Hunter".to_string(),
        "In-Possession".to_string(),
        "Striker".to_string(),
    );
    assert!(
        !map.contains_key(&custom_key),
        "custom archetype should be excluded from precomputed scores"
    );

    // All default archetypes should still be present
    for a in load_default_archetypes() {
        assert!(
            map.contains_key(&archetype_key(&a)),
            "default archetype '{:?}' should be in precomputed map",
            archetype_key(&a)
        );
    }
}

// ── On-the-fly custom scoring ──────────────────────────────────────────

#[test]
fn test_custom_archetype_quality_score_in_range() {
    let pct = load_percentiles();
    let metrics = vec![MetricWeight {
        metric_name: "xg_per_90".into(),
        weight: 1.0,
    }];
    let score = compute_quality_score(&metrics, &pct, 0);
    assert!(
        (0.0..=100.0).contains(&score),
        "quality score {score} out of range"
    );
}

#[test]
fn test_custom_archetype_value_score_in_range() {
    let raw = load_batch();
    let cost_pcts = compute_cost_pct_array(&raw);
    let pct = load_percentiles();
    let metrics = vec![MetricWeight {
        metric_name: "goals_per_90".into(),
        weight: 1.0,
    }];
    for row in 0..raw.num_rows() {
        let quality = compute_quality_score(&metrics, &pct, row);
        let value = compute_value_score(quality, cost_pcts.value(row));
        assert!(
            (0.0..=100.0).contains(&value),
            "value score {value} out of range at row {row}"
        );
        assert!(
            value <= quality + f64::EPSILON,
            "value {value} exceeds quality {quality} at row {row}"
        );
    }
}

#[test]
fn test_custom_archetype_multi_metric() {
    let pct = load_percentiles();
    let metrics = vec![
        MetricWeight { metric_name: "xg_per_90".into(), weight: 2.0 },
        MetricWeight { metric_name: "assists_per_90".into(), weight: 1.0 },
        MetricWeight { metric_name: "shots_per_90".into(), weight: 0.5 },
    ];
    let score = compute_quality_score(&metrics, &pct, 0);
    assert!(
        (0.0..=100.0).contains(&score),
        "multi-metric score {score} out of range"
    );
}

#[test]
fn test_custom_archetype_different_weights_produce_different_scores() {
    let pct = load_percentiles();
    // Find Haaland's row
    let raw = load_batch();
    let uid_idx = raw.schema().index_of("uid").unwrap();
    let uid_arr = raw
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    let haaland_row = (0..raw.num_rows())
        .find(|&i| uid_arr.value(i) == 29179241)
        .unwrap();

    // Archetype A: weights goal scoring heavily
    let metrics_a = vec![MetricWeight { metric_name: "goals_per_90".into(), weight: 1.0 }];
    // Archetype B: weights passing heavily
    let metrics_b = vec![MetricWeight { metric_name: "pass_completion_ratio".into(), weight: 1.0 }];

    let score_a = compute_quality_score(&metrics_a, &pct, haaland_row);
    let score_b = compute_quality_score(&metrics_b, &pct, haaland_row);

    assert!(
        (score_a - score_b).abs() > 1.0,
        "different archetype metrics should produce meaningfully different scores for Haaland (a={score_a}, b={score_b})"
    );
}

#[test]
fn test_custom_archetype_empty_metrics_produces_zero() {
    let pct = load_percentiles();
    let metrics = vec![];
    let score = compute_quality_score(&metrics, &pct, 0);
    assert_eq!(score, 0.0);
}

// ── Custom archetype with inverted metrics ──────────────────────────────

#[test]
fn test_custom_archetype_inverted_metric_produces_valid_score() {
    let pct = load_percentiles();
    // goals_conceded_per_90 is in DEFAULT_INVERT_COLUMNS
    let metrics = vec![MetricWeight {
        metric_name: "goals_conceded_per_90".into(),
        weight: 1.0,
    }];
    for row in 0..pct.num_rows() {
        let score = compute_quality_score(&metrics, &pct, row);
        assert!(
            (0.0..=100.0).contains(&score),
            "inverted metric score {score} out of range at row {row}"
        );
    }
}

#[test]
fn test_inverted_metric_differs_from_noninverted() {
    let pct = load_percentiles();
    // goals_conceded_per_90 is inverted (lower = better)
    let inverted_metrics = vec![MetricWeight {
        metric_name: "goals_conceded_per_90".into(),
        weight: 1.0,
    }];
    // minutes_per_goal is NOT inverted for this test comparison
    let noninverted_metrics = vec![MetricWeight {
        metric_name: "goals_per_90".into(),
        weight: 1.0,
    }];
    // They should produce different scores for at least some rows
    let mut found_different = false;
    for row in 0..pct.num_rows().min(50) {
        let inv = compute_quality_score(&inverted_metrics, &pct, row);
        let raw = compute_quality_score(&noninverted_metrics, &pct, row);
        if (inv - raw).abs() > 1.0 {
            found_different = true;
            break;
        }
    }
    assert!(found_different, "inverted and non-inverted metrics should produce different scores");
}

// ── Available metrics ──────────────────────────────────────────────────

#[test]
fn test_available_metrics_includes_known_metrics() {
    let schema = player_schema();
    let skip: &[&str] = &[
        "uid", "name", "nation", "second_nation", "club",
        "positions", "positions_list", "age", "height",
        "left_foot", "right_foot", "current_ability", "potential_ability",
        "transfer_value", "wage", "contract_expiry",
        "appearances_start", "appearances_sub", "minutes",
    ];
    let available: Vec<&str> = schema
        .fields()
        .iter()
        .map(|f| f.name().as_str())
        .filter(|n| !skip.contains(n))
        .collect();

    assert!(!available.is_empty(), "should have at least one available metric");
    assert!(available.contains(&"goals_per_90"), "should include goals_per_90");
    assert!(available.contains(&"xa_per_90"), "should include xa_per_90");
    assert!(available.contains(&"pass_completion_ratio"), "should include pass_completion_ratio");
    assert!(available.contains(&"tackles_completed_per_90"), "should include tackles_completed_per_90");
    assert!(available.contains(&"save_ratio"), "should include save_ratio");
    assert!(available.contains(&"interceptions_per_90"), "should include interceptions_per_90");
    assert!(!available.contains(&"uid"), "should NOT include uid");
    assert!(!available.contains(&"name"), "should NOT include name");
}

// ── Custom archetype in scoring pipeline (simulates build_result_batch) ─

#[test]
fn test_custom_archetype_scores_all_players_in_range() {
    let raw = load_batch();
    let pct = load_percentiles();
    let cost_pcts = compute_cost_pct_array(&raw);

    let custom_metrics = vec![
        MetricWeight { metric_name: "xg_per_90".into(), weight: 0.4 },
        MetricWeight { metric_name: "shots_per_90".into(), weight: 0.3 },
        MetricWeight { metric_name: "key_passes_per_90".into(), weight: 0.2 },
        MetricWeight { metric_name: "headers_won_per_90".into(), weight: 0.1 },
    ];

    for row in 0..raw.num_rows() {
        let quality = compute_quality_score(&custom_metrics, &pct, row);
        let value = compute_value_score(quality, cost_pcts.value(row));
        assert!(
            (0.0..=100.0).contains(&quality),
            "quality {quality} out of range at row {row}"
        );
        assert!(
            (0.0..=100.0).contains(&value),
            "value {value} out of range at row {row}"
        );
        assert!(
            value <= quality + f64::EPSILON,
            "value {value} exceeds quality {quality} at row {row}"
        );
    }
}

// ── Serialization roundtrip ────────────────────────────────────────────

#[test]
fn test_custom_archetype_serde_roundtrip() {
    let original = Archetype {
        name: "Test Arch".into(),
        position_group: "Midfielder".into(),
        phase: "In-Possession".into(),
        positions: vec!["CM".into(), "AM".into()],
        tags: vec![],
        metrics: vec![
            MetricWeight { metric_name: "pass_completion_ratio".into(), weight: 0.5 },
            MetricWeight { metric_name: "xa_per_90".into(), weight: 0.5 },
        ],
        is_custom: true,
    };

    let json = serde_json::to_string(&original).unwrap();
    let deserialized: Archetype = serde_json::from_str(&json).unwrap();

    assert_eq!(deserialized.name, "Test Arch");
    assert_eq!(deserialized.position_group, "Midfielder");
    assert_eq!(deserialized.phase, "In-Possession");
    assert_eq!(deserialized.positions, vec!["CM", "AM"]);
    assert_eq!(deserialized.metrics.len(), 2);
    assert!(deserialized.is_custom);
}

#[test]
fn test_load_default_archetypes_roundtrip_unchanged() {
    let archs = load_default_archetypes();
    let json = serde_json::to_string(&archs).unwrap();
    let deserialized: Vec<Archetype> = serde_json::from_str(&json).unwrap();

    assert_eq!(archs.len(), deserialized.len());
    for (original, loaded) in archs.iter().zip(deserialized.iter()) {
        assert_eq!(original.name, loaded.name);
        assert_eq!(original.phase, loaded.phase);
        assert_eq!(original.position_group, loaded.position_group);
        assert_eq!(original.positions, loaded.positions);
        assert_eq!(original.metrics.len(), loaded.metrics.len());
        // tags are skip-serialized, so they won't match
        assert!(!loaded.is_custom, "round-tripped default should stay false");
    }
}

// ── Dual role scenario ─────────────────────────────────────────────────

#[test]
fn test_custom_archetype_quality_scores_match_expected_pattern() {
    let raw = load_batch();
    let pct = load_percentiles();

    let uid_idx = raw.schema().index_of("uid").unwrap();
    let uid_arr = raw
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();

    let haaland_row = (0..raw.num_rows())
        .find(|&i| uid_arr.value(i) == 29179241)
        .unwrap();

    let trubin_row = (0..raw.num_rows())
        .find(|&i| uid_arr.value(i) == 71101334)
        .unwrap();

    // Custom striker archetype: goals_per_90 heavy
    let striker_custom = vec![MetricWeight {
        metric_name: "goals_per_90".into(),
        weight: 1.0,
    }];
    // Custom GK archetype: save_ratio heavy (GK stat)
    let gk_custom = vec![MetricWeight {
        metric_name: "save_ratio".into(),
        weight: 1.0,
    }];

    let haaland_striker = compute_quality_score(&striker_custom, &pct, haaland_row);
    let trubin_striker = compute_quality_score(&striker_custom, &pct, trubin_row);
    let haaland_gk = compute_quality_score(&gk_custom, &pct, haaland_row);
    let trubin_gk = compute_quality_score(&gk_custom, &pct, trubin_row);

    // Haaland should score higher on the striker archetype than Trubin
    assert!(
        haaland_striker > trubin_striker,
        "Haaland ({haaland_striker}) should outscore Trubin ({trubin_striker}) on striker custom archetype"
    );
    // Trubin should score higher on the GK archetype than Haaland
    assert!(
        trubin_gk > haaland_gk,
        "Trubin ({trubin_gk}) should outscore Haaland ({haaland_gk}) on GK custom archetype"
    );
}
