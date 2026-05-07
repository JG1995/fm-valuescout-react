use arrow::array::{Array, Float64Array, Float64Builder, Int32Array, Int64Array, StringBuilder};
use arrow::datatypes::{DataType, Field, Schema};
use arrow::record_batch::RecordBatch;
use std::collections::HashMap;
use std::sync::Arc;

pub struct Archetype {
    pub name: &'static str,
    pub positions: &'static [&'static str],
    pub metrics: &'static [(&'static str, f64)],
}

pub const ARCHETYPES: &[Archetype] = &[
    Archetype {
        name: "Shot Stopper",
        positions: &["GK"],
        metrics: &[
            ("save_ratio", 3.0),
            ("clean_sheets_ratio", 2.0),
            ("expected_save_percentage", 2.0),
            ("xgp_per_90", 1.5),
            ("saves_per_90", 1.0),
        ],
    },
    Archetype {
        name: "Ball-Playing Defender",
        positions: &["D_C", "D_L", "D_R"],
        metrics: &[
            ("pass_completion_ratio", 2.0),
            ("progressive_passes_per_90", 2.0),
            ("interceptions_per_90", 1.5),
            ("tackles_completed_per_90", 1.5),
            ("dribbles_made_per_90", 1.0),
        ],
    },
    Archetype {
        name: "Centre-Back",
        positions: &["D_C"],
        metrics: &[
            ("headers_won_per_90", 2.0),
            ("clearances_per_90", 2.0),
            ("blocks_per_90", 1.5),
            ("tackles_completed_per_90", 1.5),
            ("interceptions_per_90", 1.0),
        ],
    },
    Archetype {
        name: "Deep-Lying Playmaker",
        positions: &["DM"],
        metrics: &[
            ("pass_completion_ratio", 2.5),
            ("passes_attempted_per_90", 2.0),
            ("chances_created_per_90", 1.5),
            ("interceptions_per_90", 1.0),
            ("progressive_passes_per_90", 1.0),
        ],
    },
    Archetype {
        name: "Ball-Winning Midfielder",
        positions: &["DM", "M_C", "M_L", "M_R"],
        metrics: &[
            ("tackles_completed_per_90", 2.0),
            ("interceptions_per_90", 2.0),
            ("possession_won_per_90", 1.5),
            ("pressure_success_ratio", 1.5),
            ("distance_covered_per_90", 1.0),
        ],
    },
    Archetype {
        name: "Box-to-Box Midfielder",
        positions: &["M_C", "M_L", "M_R"],
        metrics: &[
            ("goals_per_90", 2.0),
            ("assists_per_90", 2.0),
            ("distance_covered_per_90", 1.5),
            ("passes_attempted_per_90", 1.0),
            ("progressive_passes_per_90", 1.0),
        ],
    },
    Archetype {
        name: "Wide Midfielder",
        positions: &["M_L", "M_R"],
        metrics: &[
            ("crosses_completed_per_90", 2.0),
            ("dribbles_made_per_90", 2.0),
            ("key_passes_per_90", 1.5),
            ("assists_per_90", 1.5),
            ("open_play_key_passes_per_90", 1.0),
        ],
    },
    Archetype {
        name: "Advanced Playmaker",
        positions: &["AM_C", "AM_L", "AM_R"],
        metrics: &[
            ("assists_per_90", 2.0),
            ("xa_per_90", 2.0),
            ("chances_created_per_90", 2.0),
            ("key_passes_per_90", 1.5),
            ("dribbles_made_per_90", 1.0),
        ],
    },
    Archetype {
        name: "Winger",
        positions: &["AM_L", "AM_R", "WB_L", "WB_R"],
        metrics: &[
            ("crosses_completed_per_90", 2.0),
            ("dribbles_made_per_90", 2.0),
            ("goals_per_90", 1.5),
            ("assists_per_90", 1.5),
            ("key_passes_per_90", 1.0),
        ],
    },
    Archetype {
        name: "Striker",
        positions: &["ST"],
        metrics: &[
            ("goals_per_90", 3.0),
            ("shots_on_target_per_90", 2.0),
            ("xg_per_90", 2.0),
            ("xg_per_shot", 1.5),
            ("pass_completion_ratio", 0.5),
        ],
    },
];

pub fn compute_all_archetype_scores(
    raw: &RecordBatch,
    percentiles_all: &RecordBatch,
) -> HashMap<String, RecordBatch> {
    let schema = Arc::new(Schema::new(vec![
        Field::new("uid", DataType::Int64, false),
        Field::new("name", DataType::Utf8, false),
        Field::new("archetype", DataType::Utf8, false),
        Field::new("quality_score", DataType::Float64, false),
        Field::new("value_score", DataType::Float64, false),
    ]));

    let num_rows = raw.num_rows();
    let uid_idx = raw.schema().index_of("uid").expect("uid column required");
    let name_idx = raw.schema().index_of("name").expect("name column required");
    let uid_col = raw.column(uid_idx).clone();
    let name_col = raw.column(name_idx).clone();
    let cost_pcts = compute_cost_pct_array(raw);

    let mut result = HashMap::new();

    for archetype in ARCHETYPES {
        let mut quality_builder = Float64Builder::with_capacity(num_rows);
        let mut value_builder = Float64Builder::with_capacity(num_rows);

        for row in 0..num_rows {
            let quality = compute_quality_score(archetype, percentiles_all, row);
            let value = compute_value_score(quality, cost_pcts.value(row));
            quality_builder.append_value(quality);
            value_builder.append_value(value);
        }

        let batch = RecordBatch::try_new(
            schema.clone(),
            vec![
                uid_col.clone(),
                name_col.clone(),
                {
                    let mut name_builder = StringBuilder::new();
                    for _ in 0..num_rows {
                        name_builder.append_value(archetype.name);
                    }
                    Arc::new(name_builder.finish())
                },
                Arc::new(quality_builder.finish()),
                Arc::new(value_builder.finish()),
            ],
        )
        .expect("archetype batch should build");

        result.insert(archetype.name.to_string(), batch);
    }

    result
}

fn compute_quality_score(
    archetype: &Archetype,
    percentiles: &RecordBatch,
    row: usize,
) -> f64 {
    let mut score = 0.0;
    let mut total_weight = 0.0;

    for (metric_name, weight) in archetype.metrics {
        let pct = get_percentile_value(percentiles, metric_name, row);
        score += pct * weight;
        total_weight += weight;
    }

    if total_weight > 0.0 {
        score / total_weight
    } else {
        0.0
    }
}

fn compute_value_score(quality: f64, cost_pct: f64) -> f64 {
    let discount = 1.0 - (cost_pct * 0.005);
    quality * discount.clamp(0.0, 1.0)
}

fn compute_cost_pct_array(batch: &RecordBatch) -> Float64Array {
    let col_idx = batch
        .schema()
        .index_of("transfer_value")
        .expect("transfer_value column required");
    let col = batch.column(col_idx);
    let arr = col.as_any().downcast_ref::<Int32Array>().expect("Int32Array expected");
    let num_rows = batch.num_rows();

    let mut pool: Vec<f64> = Vec::with_capacity(num_rows);
    for i in 0..num_rows {
        if arr.is_null(i) {
            pool.push(0.0);
        } else {
            pool.push(arr.value(i) as f64);
        }
    }
    pool.sort_unstable_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));

    let mut builder = Float64Builder::with_capacity(num_rows);
    for i in 0..num_rows {
        let val = if arr.is_null(i) {
            0.0
        } else {
            arr.value(i) as f64
        };
        let pct = crate::percentile::percentile_rank(&pool, val);
        builder.append_value(pct);
    }
    builder.finish()
}

fn get_percentile_value(batch: &RecordBatch, metric: &str, row: usize) -> f64 {
    let idx = match batch.schema().index_of(metric) {
        Ok(i) => i,
        Err(_) => return 0.0,
    };
    let col = batch.column(idx);
    if col.is_null(row) {
        return 0.0;
    }
    match col.data_type() {
        DataType::Float64 => col
            .as_any()
            .downcast_ref::<Float64Array>()
            .expect("Float64Array expected")
            .value(row),
        DataType::Int32 => col
            .as_any()
            .downcast_ref::<Int32Array>()
            .expect("Int32Array expected")
            .value(row) as f64,
        _ => 0.0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const CSV_PATH: &str = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../docs/notes/test-files/Test_CSV_2026_04_29.csv"
    );

    fn load_batch() -> RecordBatch {
        crate::ingest::ingest_csv(CSV_PATH).expect("test CSV should load")
    }

    fn load_percentiles() -> RecordBatch {
        let raw = load_batch();
        crate::percentile::compute_percentiles(&raw, &raw, crate::percentile::DEFAULT_INVERT_COLUMNS)
    }

    // --- compute_quality_score ---

    #[test]
    fn test_quality_score_single_metric() {
        let raw = load_batch();
        let pct = load_percentiles();
        let archetype = Archetype {
            name: "test",
            positions: &[],
            metrics: &[("goals_per_90", 1.0)],
        };
        let score = compute_quality_score(&archetype, &pct, 0);
        assert!(score >= 0.0 && score <= 100.0, "score {score} out of range");
    }

    #[test]
    fn test_quality_score_multi_metric() {
        let raw = load_batch();
        let pct = load_percentiles();
        let archetype = Archetype {
            name: "test",
            positions: &[],
            metrics: &[("goals_per_90", 2.0), ("assists_per_90", 1.0)],
        };
        let gk_row = 0;
        let score = compute_quality_score(&archetype, &pct, gk_row);
        assert!(score >= 0.0 && score <= 100.0);
    }

    #[test]
    fn test_quality_score_empty_metrics() {
        let raw = load_batch();
        let pct = load_percentiles();
        let archetype = Archetype {
            name: "test",
            positions: &[],
            metrics: &[],
        };
        let score = compute_quality_score(&archetype, &pct, 0);
        assert_eq!(score, 0.0);
    }

    // --- compute_value_score ---

    #[test]
    fn test_value_score_free_agent() {
        let v = compute_value_score(80.0, 0.0);
        assert_eq!(v, 80.0);
    }

    #[test]
    fn test_value_score_max_cost() {
        let v = compute_value_score(80.0, 100.0);
        assert!((v - 40.0).abs() < 1e-12);
    }

    #[test]
    fn test_value_score_mid_cost() {
        let v = compute_value_score(80.0, 50.0);
        assert!((v - 60.0).abs() < 1e-12);
    }

    #[test]
    fn test_value_score_zero_quality() {
        let v = compute_value_score(0.0, 50.0);
        assert_eq!(v, 0.0);
    }

    #[test]
    fn test_value_score_clamps_negative_discount() {
        // cost_pct = 300 gives discount = -0.5, clamped to 0
        let v = compute_value_score(80.0, 300.0);
        assert_eq!(v, 0.0, "value should be 0 when discount goes negative");
    }

    // --- compute_cost_pct_array ---

    #[test]
    fn test_cost_pct_known_player() {
        let raw = load_batch();
        let pcts = compute_cost_pct_array(&raw);
        assert_eq!(pcts.len(), raw.num_rows());

        let uid_arr = raw.column(raw.schema().index_of("uid").unwrap())
            .as_any().downcast_ref::<Int64Array>().unwrap();

        // Trubin has €94M — should be high percentile
        let trubin_row = (0..raw.num_rows()).find(|&i| uid_arr.value(i) == 71101334).unwrap();
        assert!(
            pcts.value(trubin_row) > 50.0,
            "Trubin with €94M should be above median cost"
        );

        // Free agent — cost percentile should be near 0
        let not_for_sale_row = (0..raw.num_rows()).find(|&i| uid_arr.value(i) == 2000115202).unwrap();
        assert_eq!(
            pcts.value(not_for_sale_row), 0.0,
            "Not-for-sale player should have 0 cost percentile"
        );
    }

    // --- compute_all_archetype_scores ---

    #[test]
    fn test_compute_all_archetype_scores_keys() {
        let raw = load_batch();
        let pct = load_percentiles();
        let map = compute_all_archetype_scores(&raw, &pct);

        for archetype in ARCHETYPES {
            assert!(
                map.contains_key(archetype.name),
                "map should contain '{}'",
                archetype.name
            );
        }
    }

    #[test]
    fn test_compute_all_archetype_scores_shape() {
        let raw = load_batch();
        let pct = load_percentiles();
        let map = compute_all_archetype_scores(&raw, &pct);

        let gk_batch = map.get("Shot Stopper").expect("Shot Stopper should exist");
        assert_eq!(gk_batch.num_rows(), raw.num_rows());
        assert_eq!(gk_batch.num_columns(), 5);

        let uid_col = gk_batch.column(0).as_any().downcast_ref::<Int64Array>().unwrap();
        assert_eq!(uid_col.value(0), 71101334, "first row should be Trubin");
    }

    #[test]
    fn test_compute_all_archetype_scores_striker_beats_gk() {
        let raw = load_batch();
        let pct = load_percentiles();
        let map = compute_all_archetype_scores(&raw, &pct);

        let striker_batch = map.get("Striker").expect("Striker should exist");
        let uid_col = striker_batch.column(0).as_any().downcast_ref::<Int64Array>().unwrap();
        let quality_col = striker_batch.column(3).as_any().downcast_ref::<Float64Array>().unwrap();

        let haaland_row = (0..striker_batch.num_rows())
            .find(|&i| uid_col.value(i) == 29179241)
            .unwrap();
        let trubin_row = (0..striker_batch.num_rows())
            .find(|&i| uid_col.value(i) == 71101334)
            .unwrap();

        assert!(
            quality_col.value(haaland_row) > quality_col.value(trubin_row),
            "Haaland should have higher Striker quality than Trubin"
        );
    }

    #[test]
    fn test_compute_all_archetype_scores_gk_beats_striker() {
        let raw = load_batch();
        let pct = load_percentiles();
        let map = compute_all_archetype_scores(&raw, &pct);

        let gk_batch = map.get("Shot Stopper").expect("Shot Stopper should exist");
        let uid_col = gk_batch.column(0).as_any().downcast_ref::<Int64Array>().unwrap();
        let quality_col = gk_batch.column(3).as_any().downcast_ref::<Float64Array>().unwrap();

        let haaland_row = (0..gk_batch.num_rows())
            .find(|&i| uid_col.value(i) == 29179241)
            .unwrap();
        let trubin_row = (0..gk_batch.num_rows())
            .find(|&i| uid_col.value(i) == 71101334)
            .unwrap();

        assert!(
            quality_col.value(trubin_row) > quality_col.value(haaland_row),
            "Trubin should have higher Shot Stopper quality than Haaland"
        );
    }

    #[test]
    fn test_all_scores_in_range() {
        let raw = load_batch();
        let pct = load_percentiles();
        let map = compute_all_archetype_scores(&raw, &pct);

        for (name, batch) in &map {
            let quality = batch.column(3).as_any().downcast_ref::<Float64Array>().unwrap();
            let value = batch.column(4).as_any().downcast_ref::<Float64Array>().unwrap();
            for i in 0..batch.num_rows() {
                assert!(
                    quality.value(i) >= 0.0 && quality.value(i) <= 100.0,
                    "quality_score {q} out of range in {name} at row {i}",
                    q = quality.value(i)
                );
                assert!(
                    value.value(i) >= 0.0 && value.value(i) <= 100.0,
                    "value_score {v} out of range in {name} at row {i}",
                    v = value.value(i)
                );
                assert!(
                    value.value(i) <= quality.value(i) + f64::EPSILON,
                    "value_score {v} exceeds quality_score {q} in {name} at row {i}",
                    v = value.value(i),
                    q = quality.value(i)
                );
            }
        }
    }
}
