use arrow::array::{Array, Float64Array, Float64Builder, Int32Array, Int64Array, StringBuilder};
use arrow::datatypes::{DataType, Field, Schema};
use arrow::record_batch::RecordBatch;
use std::collections::HashMap;
use std::sync::Arc;

use crate::archetype::model::{Archetype, MetricWeight};
use crate::state::ArchetypeKey;

pub fn compute_all_archetype_scores(
    raw: &RecordBatch,
    percentiles_all: &RecordBatch,
    archetypes: &[Archetype],
) -> Result<HashMap<ArchetypeKey, RecordBatch>, String> {
    let schema = Arc::new(Schema::new(vec![
        Field::new("uid", DataType::Int64, false),
        Field::new("name", DataType::Utf8, false),
        Field::new("archetype", DataType::Utf8, false),
        Field::new("quality_score", DataType::Float64, false),
        Field::new("value_score", DataType::Float64, false),
    ]));

    let num_rows = raw.num_rows();
    let uid_idx = raw.schema().index_of("uid").map_err(|_| "uid column missing from raw batch".to_string())?;
    let name_idx = raw.schema().index_of("name").map_err(|_| "name column missing from raw batch".to_string())?;
    let uid_col = raw.column(uid_idx).clone();
    let name_col = raw.column(name_idx).clone();
    let cost_pcts = compute_cost_pct_array(raw);

    let mut result = HashMap::new();

    const PHASE_EXPANSIONS: &[&str] = &["In-Possession", "Out-of-Possession"];

    for archetype in archetypes.iter() {
        let phases: Vec<&str> = if archetype.phase == "Both" {
            PHASE_EXPANSIONS.to_vec()
        } else {
            vec![archetype.phase.as_str()]
        };

        for phase in phases {
            let mut quality_builder = Float64Builder::with_capacity(num_rows);
            let mut value_builder = Float64Builder::with_capacity(num_rows);

            for row in 0..num_rows {
                let quality = compute_quality_score(&archetype.metrics, percentiles_all, row);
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
                            name_builder.append_value(&archetype.name);
                        }
                        Arc::new(name_builder.finish())
                    },
                    Arc::new(quality_builder.finish()),
                    Arc::new(value_builder.finish()),
                ],
            )
            .map_err(|e| format!("Failed to build archetype score batch: {e}"))?;

            let key: ArchetypeKey = (
                archetype.name.clone(),
                phase.to_string(),
            );
            result.insert(key, batch);
        }
    }

    Ok(result)
}

pub fn compute_quality_score(
    metrics: &[MetricWeight],
    percentiles: &RecordBatch,
    row: usize,
) -> f64 {
    let mut score = 0.0;
    let mut total_weight = 0.0;

    for m in metrics {
        let pct = get_percentile_value(percentiles, &m.metric_name, row);
        score += pct * m.weight;
        total_weight += m.weight;
    }

    if total_weight > 0.0 {
        score / total_weight
    } else {
        0.0
    }
}

pub fn compute_value_score(quality: f64, cost_pct: f64) -> f64 {
    let discount = 1.0 - (cost_pct * 0.005);
    quality * discount.clamp(0.0, 1.0)
}

pub fn compute_cost_pct_array(batch: &RecordBatch) -> Float64Array {
    let col_idx = match batch.schema().index_of("transfer_value") {
        Ok(i) => i,
        Err(_) => return Float64Array::from(vec![0.0; batch.num_rows()]),
    };
    let col = batch.column(col_idx);
    let arr = match col.as_any().downcast_ref::<Int64Array>() {
        Some(a) => a,
        None => return Float64Array::from(vec![0.0; batch.num_rows()]),
    };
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
        let pct = crate::data::arrow::percentile_rank(&pool, val);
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
            .map(|arr| arr.value(row))
            .unwrap_or(0.0),
        DataType::Int32 => col
            .as_any()
            .downcast_ref::<Int32Array>()
            .map(|arr| arr.value(row) as f64)
            .unwrap_or(0.0),
        _ => 0.0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use arrow::array::Int64Array;
    use crate::archetype::model::load_default_archetypes;

    const CSV_PATH: &str = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../docs/notes/test-files/Test_CSV_2026_04_29.csv"
    );

    fn load_batch() -> RecordBatch {
        crate::data::ingest::ingest_csv(CSV_PATH, 0).expect("test CSV should load")
    }

    fn load_percentiles() -> RecordBatch {
        let raw = load_batch();
        crate::analysis::percentile::compute_percentiles(&raw, &raw,         crate::analysis::percentile::DEFAULT_INVERT_COLUMNS)
    }

    fn find_archetype<'a>(
        archetypes: &'a [Archetype],
        name: &str,
        phase: &str,
    ) -> &'a Archetype {
        archetypes
            .iter()
            .find(|a| a.name == name && a.phase == phase)
            .unwrap_or_else(|| {
                panic!("archetype '{name}' ({phase}) not found")
            })
    }

    fn archetype_key(a: &Archetype) -> ArchetypeKey {
        (a.name.clone(), a.phase.clone())
    }

    // --- compute_quality_score ---

    #[test]
    fn test_quality_score_single_metric() {
        let pct = load_percentiles();
        let metrics = vec![MetricWeight {
            metric_name: "goals_per_90".to_string(),
            weight: 1.0,
        }];
        let score = compute_quality_score(&metrics, &pct, 0);
        assert!(score >= 0.0 && score <= 100.0, "score {score} out of range");
    }

    #[test]
    fn test_quality_score_multi_metric() {
        let pct = load_percentiles();
        let metrics = vec![
            MetricWeight { metric_name: "goals_per_90".to_string(), weight: 2.0 },
            MetricWeight { metric_name: "assists_per_90".to_string(), weight: 1.0 },
        ];
        let score = compute_quality_score(&metrics, &pct, 0);
        assert!(score >= 0.0 && score <= 100.0);
    }

    #[test]
    fn test_quality_score_empty_metrics() {
        let pct = load_percentiles();
        let metrics = vec![];
        let score = compute_quality_score(&metrics, &pct, 0);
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
        let v = compute_value_score(80.0, 300.0);
        assert_eq!(v, 0.0, "value should be 0 when discount goes negative");
    }

    // --- compute_cost_pct_array ---

    #[test]
    fn test_cost_pct_known_player() {
        let raw = load_batch();
        let pcts = compute_cost_pct_array(&raw);
        assert_eq!(pcts.len(), raw.num_rows());

        let uid_arr = raw
            .column(raw.schema().index_of("uid").unwrap())
            .as_any()
            .downcast_ref::<Int64Array>()
            .unwrap();

        let trubin_row = (0..raw.num_rows())
            .find(|&i| uid_arr.value(i) == 71101334)
            .unwrap();
        assert!(
            pcts.value(trubin_row) > 50.0,
            "Trubin with €94M should be above median cost"
        );

        let not_for_sale_row = (0..raw.num_rows())
            .find(|&i| uid_arr.value(i) == 2000115202)
            .unwrap();
        assert!(
            pcts.value(not_for_sale_row) > 99.0,
            "Not-for-sale player should be at ~100% cost percentile, got {}",
            pcts.value(not_for_sale_row)
        );
    }

    // --- compute_all_archetype_scores ---

    #[test]
    fn test_compute_all_archetype_scores_keys() {
        let raw = load_batch();
        let pct = load_percentiles();
        let archetypes = load_default_archetypes();
        let map = compute_all_archetype_scores(&raw, &pct, &archetypes).unwrap();

        for a in &archetypes {
            let key = archetype_key(a);
            assert!(
                map.contains_key(&key),
                "map should contain '{key:?}'",
            );
        }
    }

    #[test]
    fn test_compute_all_archetype_scores_shape() {
        let raw = load_batch();
        let pct = load_percentiles();
        let archetypes = load_default_archetypes();
        let map = compute_all_archetype_scores(&raw, &pct, &archetypes).unwrap();

        let gk = find_archetype(&archetypes, "Traditional Goalkeeper", "In-Possession");
        let gk_batch = map
            .get(&archetype_key(gk))
            .expect("Traditional Goalkeeper (In-Possession) should exist");

        assert_eq!(gk_batch.num_rows(), raw.num_rows());
        assert_eq!(gk_batch.num_columns(), 5);

        let uid_col = gk_batch
            .column(0)
            .as_any()
            .downcast_ref::<Int64Array>()
            .unwrap();
        assert_eq!(uid_col.value(0), 71101334, "first row should be Trubin");
    }

    #[test]
    fn test_compute_all_archetype_scores_striker_beats_gk() {
        let raw = load_batch();
        let pct = load_percentiles();
        let archetypes = load_default_archetypes();
        let map = compute_all_archetype_scores(&raw, &pct, &archetypes).unwrap();

        let centre_forward = find_archetype(&archetypes, "Centre Forward", "In-Possession");
        let batch = map.get(&archetype_key(centre_forward))
            .expect("Centre Forward (In-Possession) should exist");
        let uid_col = batch.column(0).as_any().downcast_ref::<Int64Array>().unwrap();
        let quality_col = batch.column(3).as_any().downcast_ref::<Float64Array>().unwrap();

        let haaland_row = (0..batch.num_rows())
            .find(|&i| uid_col.value(i) == 29179241)
            .unwrap();
        let trubin_row = (0..batch.num_rows())
            .find(|&i| uid_col.value(i) == 71101334)
            .unwrap();

        assert!(
            quality_col.value(haaland_row) > quality_col.value(trubin_row),
            "Haaland should have higher Centre Forward quality than Trubin"
        );
    }

    #[test]
    fn test_compute_all_archetype_scores_gk_beats_striker() {
        let raw = load_batch();
        let pct = load_percentiles();
        let archetypes = load_default_archetypes();
        let map = compute_all_archetype_scores(&raw, &pct, &archetypes).unwrap();

        let traditional_gk = find_archetype(&archetypes, "Traditional Goalkeeper", "Out-of-Possession");
        let batch = map.get(&archetype_key(traditional_gk))
            .expect("Traditional Goalkeeper (Out-of-Possession) should exist");
        let uid_col = batch.column(0).as_any().downcast_ref::<Int64Array>().unwrap();
        let quality_col = batch.column(3).as_any().downcast_ref::<Float64Array>().unwrap();

        let haaland_row = (0..batch.num_rows())
            .find(|&i| uid_col.value(i) == 29179241)
            .unwrap();
        let trubin_row = (0..batch.num_rows())
            .find(|&i| uid_col.value(i) == 71101334)
            .unwrap();

        assert!(
            quality_col.value(trubin_row) > quality_col.value(haaland_row),
            "Trubin should have higher Traditional Goalkeeper quality than Haaland"
        );
    }

    #[test]
    fn test_all_scores_in_range() {
        let raw = load_batch();
        let pct = load_percentiles();
        let archetypes = load_default_archetypes();
        let map = compute_all_archetype_scores(&raw, &pct, &archetypes).unwrap();

        for (key, batch) in &map {
            let quality = batch.column(3).as_any().downcast_ref::<Float64Array>().unwrap();
            let value = batch.column(4).as_any().downcast_ref::<Float64Array>().unwrap();
            for i in 0..batch.num_rows() {
                assert!(
                    quality.value(i) >= 0.0 && quality.value(i) <= 100.0,
                    "quality_score {q} out of range in {key:?} at row {i}",
                    q = quality.value(i)
                );
                assert!(
                    value.value(i) >= 0.0 && value.value(i) <= 100.0,
                    "value_score {v} out of range in {key:?} at row {i}",
                    v = value.value(i)
                );
                assert!(
                    value.value(i) <= quality.value(i) + f64::EPSILON,
                    "value_score {v} exceeds quality_score {q} in {key:?} at row {i}",
                    v = value.value(i),
                    q = quality.value(i)
                );
            }
        }
    }

    /// After merging Winger-group and Wide-Midfielder-group "Winger"
    /// archetypes, verify the canonical version has all four winger positions
    /// and produces a single score entry.
    #[test]
    fn test_merged_winger_has_expanded_positions() {
        let raw = load_batch();
        let pct = load_percentiles();
        let archetypes = load_default_archetypes();

        let winger = find_archetype(&archetypes, "Winger", "In-Possession");
        let mut expected = vec!["AM_L", "AM_R", "M_L", "M_R"];
        expected.sort();
        let mut actual = winger.positions.clone();
        actual.sort();
        assert_eq!(
            actual, expected,
            "Merged Winger should be eligible for all four winger positions"
        );

        let map = compute_all_archetype_scores(&raw, &pct, &archetypes).unwrap();
        let winger_entry = map.get(&("Winger".to_string(), "In-Possession".to_string()));
        assert!(winger_entry.is_some(), "Winger (In-Possession) should exist");
        assert_ne!(winger_entry.unwrap().num_rows(), 0);
    }
}
