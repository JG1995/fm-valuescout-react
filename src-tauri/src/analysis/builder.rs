use arrow::array::Array;
use arrow::datatypes::{DataType, Field, Schema};
use arrow::record_batch::RecordBatch;
use std::sync::Arc;

use crate::archetype::model::MetricWeight;
use crate::analysis::league;
use crate::analysis::scoring::{compute_cost_pct_array, compute_quality_score, compute_value_score};
use crate::data::arrow as ah;

// ── Precomputed column indices ─────────────────────────────────────────

struct IdentityIndices {
    uid: usize,
    name: usize,
    age: usize,
    club: usize,
    division: usize,
    positions: usize,
    nation: usize,
    second_nation: usize,
    transfer_value: usize,
    asking_price: usize,
    appearances_start: usize,
    appearances_sub: usize,
    source: usize,
}

fn resolve_identity_indices(schema: &Schema) -> Result<IdentityIndices, String> {
    Ok(IdentityIndices {
        uid: schema
            .index_of("uid")
            .map_err(|_| "filtered batch missing 'uid'".to_string())?,
        name: schema
            .index_of("name")
            .map_err(|_| "filtered batch missing 'name'".to_string())?,
        age: schema
            .index_of("age")
            .map_err(|_| "filtered batch missing 'age'".to_string())?,
        club: schema
            .index_of("club")
            .map_err(|_| "filtered batch missing 'club'".to_string())?,
        division: schema
            .index_of("division")
            .map_err(|_| "filtered batch missing 'division'".to_string())?,
        positions: schema
            .index_of("positions")
            .map_err(|_| "filtered batch missing 'positions'".to_string())?,
        nation: schema
            .index_of("nation")
            .map_err(|_| "filtered batch missing 'nation'".to_string())?,
        second_nation: schema
            .index_of("second_nation")
            .map_err(|_| "filtered batch missing 'second_nation'".to_string())?,
        transfer_value: schema
            .index_of("transfer_value")
            .map_err(|_| "filtered batch missing 'transfer_value'".to_string())?,
        asking_price: schema
            .index_of("asking_price")
            .map_err(|_| "filtered batch missing 'asking_price'".to_string())?,
        appearances_start: schema
            .index_of("appearances_start")
            .map_err(|_| "filtered batch missing 'appearances_start'".to_string())?,
        appearances_sub: schema
            .index_of("appearances_sub")
            .map_err(|_| "filtered batch missing 'appearances_sub'".to_string())?,
        source: schema
            .index_of("source")
            .map_err(|_| "filtered batch missing 'source'".to_string())?,
    })
}

// ── Single-archetype result builder ────────────────────────────────────

pub fn build_result_batch(
    filtered: &RecordBatch,
    percentiles: &RecordBatch,
    archetype_metrics: &[MetricWeight],
    display_columns: Option<&[String]>,
) -> Result<RecordBatch, String> {
    let ids = resolve_identity_indices(&filtered.schema())?;
    let num_rows = filtered.num_rows();

    let filtered_uids = ah::downcast_uid_array(filtered, ids.uid)?;
    let pct_map = ah::build_uid_map(percentiles);

    let display = match display_columns {
        Some(cols) => cols.to_vec(),
        None => archetype_metrics
            .iter()
            .map(|m| m.metric_name.clone())
            .collect(),
    };

    let pct_metric_indices: Vec<usize> = display
        .iter()
        .map(|name| {
            percentiles
                .schema()
                .index_of(name)
                .map_err(|_| format!("Metric '{name}' not found in percentiles schema"))
        })
        .collect::<Result<Vec<_>, String>>()?;

    let raw_metric_indices: Vec<Option<usize>> = display
        .iter()
        .map(|name| filtered.schema().index_of(name).ok())
        .collect();

    let cost_pcts = compute_cost_pct_array(filtered);

    let mut quality_builder = arrow::array::Float64Builder::with_capacity(num_rows);
    let mut value_builder = arrow::array::Float64Builder::with_capacity(num_rows);
    let mut pct_metric_builders: Vec<arrow::array::Float64Builder> = (0..display.len())
        .map(|_| arrow::array::Float64Builder::with_capacity(num_rows))
        .collect();
    let mut raw_metric_builders: Vec<arrow::array::Float64Builder> = (0..display.len())
        .map(|_| arrow::array::Float64Builder::with_capacity(num_rows))
        .collect();
    let mut mult_builder = arrow::array::Float64Builder::with_capacity(num_rows);

    for row in 0..num_rows {
        let uid = filtered_uids.value(row);

        let &p_row = pct_map.get(&uid).ok_or_else(|| {
            format!(
                "Player uid {uid} present in filtered data but missing from percentiles batch"
            )
        })?;

        let quality = compute_quality_score(archetype_metrics, percentiles, p_row);
        let division_str = ah::read_str_at(filtered, ids.division, row);
        let league_mult = league::multiplier(division_str);
        let quality = quality * league_mult;
        let value = compute_value_score(quality, cost_pcts.value(row));
        quality_builder.append_value(quality);
        value_builder.append_value(value);
        mult_builder.append_value(league_mult);

        for (i, &col_idx) in pct_metric_indices.iter().enumerate() {
            pct_metric_builders[i].append_value(ah::read_f64_at(percentiles, col_idx, p_row));
        }
        for (i, &raw_idx) in raw_metric_indices.iter().enumerate() {
            match raw_idx {
                Some(idx) => {
                    let raw_col = filtered.column(idx);
                    if raw_col.is_null(row) {
                        raw_metric_builders[i].append_null();
                    } else {
                        raw_metric_builders[i].append_value(ah::read_f64_at(filtered, idx, row));
                    }
                }
                None => {
                    let col_idx = pct_metric_indices[i];
                    raw_metric_builders[i].append_value(ah::read_f64_at(percentiles, col_idx, p_row));
                }
            }
        }
    }

    let mut fields = vec![
        Field::new("uid", DataType::Int64, false),
        Field::new("name", DataType::Utf8, false),
        Field::new("club", DataType::Utf8, false),
        Field::new("division", DataType::Utf8, false),
        Field::new("nation", DataType::Utf8, false),
        Field::new("second_nation", DataType::Utf8, false),
        Field::new("positions", DataType::Utf8, false),
        Field::new("age", DataType::Int32, false),
        Field::new("transfer_value", DataType::Int64, true),
        Field::new("asking_price", DataType::Int64, true),
        Field::new("appearances_start", DataType::Int32, false),
        Field::new("appearances_sub", DataType::Int32, false),
        Field::new("source", DataType::Int8, false),
        Field::new("quality_score", DataType::Float64, false),
        Field::new("value_score", DataType::Float64, false),
        Field::new("league_multiplier", DataType::Float64, false),
    ];

    let mut columns: Vec<Arc<dyn Array>> = vec![
        filtered.column(ids.uid).clone(),
        filtered.column(ids.name).clone(),
        filtered.column(ids.club).clone(),
        filtered.column(ids.division).clone(),
        filtered.column(ids.nation).clone(),
        filtered.column(ids.second_nation).clone(),
        filtered.column(ids.positions).clone(),
        filtered.column(ids.age).clone(),
        filtered.column(ids.transfer_value).clone(),
        filtered.column(ids.asking_price).clone(),
        filtered.column(ids.appearances_start).clone(),
        filtered.column(ids.appearances_sub).clone(),
        filtered.column(ids.source).clone(),
        Arc::new(quality_builder.finish()),
        Arc::new(value_builder.finish()),
        Arc::new(mult_builder.finish()),
    ];

    for (i, name) in display.iter().enumerate() {
        fields.push(Field::new(name, DataType::Float64, true));
        columns.push(Arc::new(raw_metric_builders[i].finish()));
        fields.push(Field::new(
            &format!("{name}_pct"),
            DataType::Float64,
            true,
        ));
        columns.push(Arc::new(pct_metric_builders[i].finish()));
    }

    let schema = Arc::new(Schema::new(fields));
    RecordBatch::try_new(schema, columns)
        .map_err(|e| format!("Failed to construct result RecordBatch: {e}"))
}

// ── Dual-archetype result builder ──────────────────────────────────────

pub fn build_dual_result_batch(
    filtered: &RecordBatch,
    percentiles: &RecordBatch,
    ip_metrics: Option<&[MetricWeight]>,
    op_metrics: Option<&[MetricWeight]>,
    display_columns: Option<&[String]>,
) -> Result<RecordBatch, String> {
    let ids = resolve_identity_indices(&filtered.schema())?;
    let num_rows = filtered.num_rows();

    let filtered_uids = ah::downcast_uid_array(filtered, ids.uid)?;
    let pct_map = ah::build_uid_map(percentiles);
    let cost_pcts = compute_cost_pct_array(filtered);

    // Determine display columns: user-provided or deduplicated union of archetype metric names
    let display: Vec<String> = match display_columns {
        Some(cols) => cols.to_vec(),
        None => {
            let mut names: Vec<String> = Vec::new();
            if let Some(metrics) = ip_metrics {
                for mw in metrics {
                    if !names.contains(&mw.metric_name) {
                        names.push(mw.metric_name.clone());
                    }
                }
            }
            if let Some(metrics) = op_metrics {
                for mw in metrics {
                    if !names.contains(&mw.metric_name) {
                        names.push(mw.metric_name.clone());
                    }
                }
            }
            names
        }
    };

    // Resolve display column indices
    let pct_metric_indices: Vec<usize> = display
        .iter()
        .map(|name| {
            percentiles
                .schema()
                .index_of(name)
                .map_err(|_| format!("Metric '{name}' not found in percentiles schema"))
        })
        .collect::<Result<Vec<_>, String>>()?;

    let raw_metric_indices: Vec<Option<usize>> = display
        .iter()
        .map(|name| filtered.schema().index_of(name).ok())
        .collect();

    // ── Compute quality/value per archetype per row ───────────────────
    let ip_qualities: Option<Vec<f64>> = ip_metrics.map(|m| {
        (0..num_rows)
            .map(|row| {
                let uid = filtered_uids.value(row);
                let &p_row = pct_map.get(&uid).expect("uid in pct_map");
                compute_quality_score(m, percentiles, p_row)
            })
            .collect()
    });


    let op_qualities: Option<Vec<f64>> = op_metrics.map(|m| {
        (0..num_rows)
            .map(|row| {
                let uid = filtered_uids.value(row);
                let &p_row = pct_map.get(&uid).expect("uid in pct_map");
                compute_quality_score(m, percentiles, p_row)
            })
            .collect()
    });

    // ── Individual archetype score columns ────────────────────────────
    let mut quality_ip_builder = arrow::array::Float64Builder::with_capacity(num_rows);
    let mut value_ip_builder = arrow::array::Float64Builder::with_capacity(num_rows);
    let mut quality_op_builder = arrow::array::Float64Builder::with_capacity(num_rows);
    let mut value_op_builder = arrow::array::Float64Builder::with_capacity(num_rows);
    let mut mult_builder = arrow::array::Float64Builder::with_capacity(num_rows);

    for row in 0..num_rows {
        let division_str = ah::read_str_at(filtered, ids.division, row);
        let league_mult = league::multiplier(division_str);

        match ip_qualities.as_ref().map(|v| v[row] * league_mult) {
            Some(q) => {
                quality_ip_builder.append_value(q);
                value_ip_builder.append_value(compute_value_score(q, cost_pcts.value(row)));
            }
            None => {
                quality_ip_builder.append_null();
                value_ip_builder.append_null();
            }
        }
        match op_qualities.as_ref().map(|v| v[row] * league_mult) {
            Some(q) => {
                quality_op_builder.append_value(q);
                value_op_builder.append_value(compute_value_score(q, cost_pcts.value(row)));
            }
            None => {
                quality_op_builder.append_null();
                value_op_builder.append_null();
            }
        }
        mult_builder.append_value(league_mult);
    }

    // ── Build display metric columns (flat, no phase prefix) ──────────
    let mut pct_builders: Vec<arrow::array::Float64Builder> = (0..display.len())
        .map(|_| arrow::array::Float64Builder::with_capacity(num_rows))
        .collect();
    let mut raw_builders: Vec<arrow::array::Float64Builder> = (0..display.len())
        .map(|_| arrow::array::Float64Builder::with_capacity(num_rows))
        .collect();

    for row in 0..num_rows {
        let uid = filtered_uids.value(row);
        let &p_row = pct_map.get(&uid).expect("uid in pct_map");

        for (i, &pct_idx) in pct_metric_indices.iter().enumerate() {
            pct_builders[i].append_value(ah::read_f64_at(percentiles, pct_idx, p_row));
        }
        for (i, &raw_idx) in raw_metric_indices.iter().enumerate() {
            match raw_idx {
                Some(idx) => {
                    let col = filtered.column(idx);
                    if col.is_null(row) {
                        raw_builders[i].append_null();
                    } else {
                        raw_builders[i].append_value(ah::read_f64_at(filtered, idx, row));
                    }
                }
                None => {
                    raw_builders[i].append_value(ah::read_f64_at(percentiles, pct_metric_indices[i], p_row));
                }
            }
        }
    }

    // ── Assemble result ───────────────────────────────────────────────
    let mut fields = vec![
        Field::new("uid", DataType::Int64, false),
        Field::new("name", DataType::Utf8, false),
        Field::new("club", DataType::Utf8, false),
        Field::new("division", DataType::Utf8, false),
        Field::new("nation", DataType::Utf8, false),
        Field::new("second_nation", DataType::Utf8, false),
        Field::new("positions", DataType::Utf8, false),
        Field::new("age", DataType::Int32, false),
        Field::new("transfer_value", DataType::Int64, true),
        Field::new("asking_price", DataType::Int64, true),
        Field::new("appearances_start", DataType::Int32, false),
        Field::new("appearances_sub", DataType::Int32, false),
        Field::new("source", DataType::Int8, false),
        Field::new("quality_score_ip", DataType::Float64, true),
        Field::new("value_score_ip", DataType::Float64, true),
        Field::new("quality_score_op", DataType::Float64, true),
        Field::new("value_score_op", DataType::Float64, true),
        Field::new("league_multiplier", DataType::Float64, false),
    ];

    let mut columns: Vec<Arc<dyn Array>> = vec![
        filtered.column(ids.uid).clone(),
        filtered.column(ids.name).clone(),
        filtered.column(ids.club).clone(),
        filtered.column(ids.division).clone(),
        filtered.column(ids.nation).clone(),
        filtered.column(ids.second_nation).clone(),
        filtered.column(ids.positions).clone(),
        filtered.column(ids.age).clone(),
        filtered.column(ids.transfer_value).clone(),
        filtered.column(ids.asking_price).clone(),
        filtered.column(ids.appearances_start).clone(),
        filtered.column(ids.appearances_sub).clone(),
        filtered.column(ids.source).clone(),
        Arc::new(quality_ip_builder.finish()),
        Arc::new(value_ip_builder.finish()),
        Arc::new(quality_op_builder.finish()),
        Arc::new(value_op_builder.finish()),
        Arc::new(mult_builder.finish()),
    ];

    for (i, name) in display.iter().enumerate() {
        fields.push(Field::new(name, DataType::Float64, true));
        columns.push(Arc::new(raw_builders[i].finish()));
        fields.push(Field::new(&format!("{name}_pct"), DataType::Float64, true));
        columns.push(Arc::new(pct_builders[i].finish()));
    }

    let schema = Arc::new(Schema::new(fields));
    RecordBatch::try_new(schema, columns)
        .map_err(|e| format!("Failed to construct dual result RecordBatch: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use arrow::array::{Float64Array, Int64Array};
    use crate::archetype::model::MetricWeight;
    use crate::analysis::percentile::{compute_percentiles, filter_by_positions, DEFAULT_INVERT_COLUMNS};

    const CSV_PATH: &str = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../docs/notes/test-files/Test_CSV_2026_04_29.csv"
    );

    static LEAGUE_INIT: std::sync::Once = std::sync::Once::new();
    fn ensure_league_init() {
        LEAGUE_INIT.call_once(|| {
            crate::analysis::league::init();
        });
    }

    static TEST_DATA: std::sync::OnceLock<(RecordBatch, RecordBatch)> = std::sync::OnceLock::new();

    fn get_test_data() -> &'static (RecordBatch, RecordBatch) {
        TEST_DATA.get_or_init(|| {
            ensure_league_init();
            let raw = crate::data::ingest::ingest_csv(CSV_PATH, 0).expect("test CSV should load");
            let pct = compute_percentiles(&raw, &raw, DEFAULT_INVERT_COLUMNS);
            (raw, pct)
        })
    }

    // ── build_result_batch ──────────────────────────────────────────────

    #[test]
    fn build_result_batch_has_expected_columns() {
        let (raw, pct) = get_test_data();
        let filtered = filter_by_positions(raw, &["ST".to_string()]);

        let metrics = vec![
            MetricWeight { metric_name: "goals_per_90".into(), weight: 0.6 },
            MetricWeight { metric_name: "xg_per_90".into(), weight: 0.4 },
        ];

        let result = build_result_batch(&filtered, pct, &metrics, None).unwrap();

        let schema = result.schema();
        assert!(schema.index_of("uid").is_ok(), "must have uid");
        assert!(schema.index_of("name").is_ok(), "must have name");
        assert!(schema.index_of("quality_score").is_ok(), "must have quality_score");
        assert!(schema.index_of("value_score").is_ok(), "must have value_score");
        assert!(schema.index_of("league_multiplier").is_ok(), "must have league_multiplier");
        assert!(schema.index_of("goals_per_90").is_ok(), "must have raw metric column");
        assert!(schema.index_of("goals_per_90_pct").is_ok(), "must have percentile column");
    }

    #[test]
    fn build_result_batch_scores_in_range() {
        let (raw, pct) = get_test_data();
        let filtered = filter_by_positions(raw, &["ST".to_string()]);

        let metrics = vec![
            MetricWeight { metric_name: "goals_per_90".into(), weight: 1.0 },
        ];

        let result = build_result_batch(&filtered, pct, &metrics, None).unwrap();

        let quality_idx = result.schema().index_of("quality_score").unwrap();
        let value_idx = result.schema().index_of("value_score").unwrap();
        let quality = result.column(quality_idx).as_any().downcast_ref::<Float64Array>().unwrap();
        let value = result.column(value_idx).as_any().downcast_ref::<Float64Array>().unwrap();

        for i in 0..result.num_rows() {
            let q = quality.value(i);
            let v = value.value(i);
            assert!(q >= 0.0 && q <= 100.0, "quality {q} out of range at row {i}");
            assert!(v >= 0.0 && v <= 100.0, "value {v} out of range at row {i}");
            assert!(v <= q + f64::EPSILON, "value {v} exceeds quality {q} at row {i}");
        }
    }

    #[test]
    fn build_result_batch_row_count_matches_filtered() {
        let (raw, pct) = get_test_data();
        let filtered = filter_by_positions(raw, &["GK".to_string()]);

        let metrics = vec![
            MetricWeight { metric_name: "saves_per_90".into(), weight: 1.0 },
        ];

        let result = build_result_batch(&filtered, pct, &metrics, None).unwrap();
        assert_eq!(result.num_rows(), filtered.num_rows());
    }

    #[test]
    fn build_result_batch_custom_display_columns() {
        let (raw, pct) = get_test_data();
        let filtered = filter_by_positions(raw, &["ST".to_string()]);

        let metrics = vec![
            MetricWeight { metric_name: "goals_per_90".into(), weight: 1.0 },
        ];
        let display = vec!["shots_per_90".to_string(), "assists_per_90".to_string()];

        let result = build_result_batch(&filtered, pct, &metrics, Some(&display)).unwrap();

        let schema = result.schema();
        assert!(schema.index_of("shots_per_90").is_ok(), "must have custom display column");
        assert!(schema.index_of("shots_per_90_pct").is_ok(), "must have custom display percentile");
        assert!(schema.index_of("assists_per_90").is_ok(), "must have custom display column");
        assert!(schema.index_of("assists_per_90_pct").is_ok(), "must have custom display percentile");
    }

    #[test]
    fn build_result_batch_league_multiplier_applied() {
        let (raw, pct) = get_test_data();
        let filtered = filter_by_positions(raw, &["ST".to_string()]);

        let metrics = vec![
            MetricWeight { metric_name: "goals_per_90".into(), weight: 1.0 },
        ];

        let result = build_result_batch(&filtered, pct, &metrics, None).unwrap();

        let mult_idx = result.schema().index_of("league_multiplier").unwrap();
        let mult = result.column(mult_idx).as_any().downcast_ref::<Float64Array>().unwrap();

        for i in 0..result.num_rows() {
            let m = mult.value(i);
            assert!(m > 0.0 && m <= 1.0, "league multiplier {m} out of range at row {i}");
        }
    }

    #[test]
    fn build_result_batch_uid_column_preserved() {
        let (raw, pct) = get_test_data();
        let filtered = filter_by_positions(raw, &["GK".to_string()]);

        let metrics = vec![
            MetricWeight { metric_name: "saves_per_90".into(), weight: 1.0 },
        ];

        let result = build_result_batch(&filtered, pct, &metrics, None).unwrap();

        let uid_idx = result.schema().index_of("uid").unwrap();
        let uid_result = result.column(uid_idx).as_any().downcast_ref::<Int64Array>().unwrap();
        let uid_filtered = filtered.column(filtered.schema().index_of("uid").unwrap())
            .as_any().downcast_ref::<Int64Array>().unwrap();

        for i in 0..result.num_rows() {
            assert_eq!(uid_result.value(i), uid_filtered.value(i),
                "uid mismatch at row {i}");
        }
    }

    // ── build_dual_result_batch ─────────────────────────────────────────

    #[test]
    fn build_dual_result_batch_has_ip_and_op_columns() {
        let (raw, pct) = get_test_data();
        let filtered = filter_by_positions(raw, &["ST".to_string()]);

        let ip_metrics = vec![
            MetricWeight { metric_name: "goals_per_90".into(), weight: 1.0 },
        ];
        let op_metrics = vec![
            MetricWeight { metric_name: "tackles_completed_per_90".into(), weight: 1.0 },
        ];

        let result = build_dual_result_batch(
            &filtered, pct,
            Some(&ip_metrics), Some(&op_metrics),
            None,
        ).unwrap();

        let schema = result.schema();
        assert!(schema.index_of("quality_score_ip").is_ok(), "must have quality_score_ip");
        assert!(schema.index_of("value_score_ip").is_ok(), "must have value_score_ip");
        assert!(schema.index_of("quality_score_op").is_ok(), "must have quality_score_op");
        assert!(schema.index_of("value_score_op").is_ok(), "must have value_score_op");
        assert!(schema.index_of("league_multiplier").is_ok(), "must have league_multiplier");
    }

    #[test]
    fn build_dual_result_batch_scores_in_range() {
        let (raw, pct) = get_test_data();
        let filtered = filter_by_positions(raw, &["ST".to_string()]);

        let ip_metrics = vec![
            MetricWeight { metric_name: "goals_per_90".into(), weight: 1.0 },
        ];
        let op_metrics = vec![
            MetricWeight { metric_name: "pressures_completed_per_90".into(), weight: 1.0 },
        ];

        let result = build_dual_result_batch(
            &filtered, pct,
            Some(&ip_metrics), Some(&op_metrics),
            None,
        ).unwrap();

        let q_ip_idx = result.schema().index_of("quality_score_ip").unwrap();
        let q_op_idx = result.schema().index_of("quality_score_op").unwrap();

        let q_ip = result.column(q_ip_idx).as_any().downcast_ref::<Float64Array>().unwrap();
        let q_op = result.column(q_op_idx).as_any().downcast_ref::<Float64Array>().unwrap();

        for i in 0..result.num_rows() {
            if !q_ip.is_null(i) {
                let q = q_ip.value(i);
                assert!(q >= 0.0 && q <= 100.0,
                    "ip quality {q} out of range at row {i}");
            }
            if !q_op.is_null(i) {
                let q = q_op.value(i);
                assert!(q >= 0.0 && q <= 100.0,
                    "op quality {q} out of range at row {i}");
            }
        }
    }

    #[test]
    fn build_dual_result_batch_ip_only_nulls_op() {
        let (raw, pct) = get_test_data();
        let filtered = filter_by_positions(raw, &["ST".to_string()]);

        let ip_metrics = vec![
            MetricWeight { metric_name: "goals_per_90".into(), weight: 1.0 },
        ];

        let result = build_dual_result_batch(
            &filtered, pct,
            Some(&ip_metrics), None,
            None,
        ).unwrap();

        let q_op_idx = result.schema().index_of("quality_score_op").unwrap();
        let q_op = result.column(q_op_idx).as_any().downcast_ref::<Float64Array>().unwrap();

        for i in 0..result.num_rows() {
            assert!(q_op.is_null(i), "OP quality should be null when no OP metrics at row {i}");
        }
    }

    #[test]
    fn build_dual_result_batch_row_count_matches_filtered() {
        let (raw, pct) = get_test_data();
        let filtered = filter_by_positions(raw, &["GK".to_string()]);

        let ip_metrics = vec![
            MetricWeight { metric_name: "saves_per_90".into(), weight: 1.0 },
        ];

        let result = build_dual_result_batch(
            &filtered, pct,
            Some(&ip_metrics), None,
            None,
        ).unwrap();

        assert_eq!(result.num_rows(), filtered.num_rows());
    }

    #[test]
    fn build_dual_result_batch_display_columns_deduplicated() {
        let (raw, pct) = get_test_data();
        let filtered = filter_by_positions(raw, &["ST".to_string()]);

        let ip_metrics = vec![
            MetricWeight { metric_name: "goals_per_90".into(), weight: 0.6 },
            MetricWeight { metric_name: "shots_per_90".into(), weight: 0.4 },
        ];
        let op_metrics = vec![
            MetricWeight { metric_name: "goals_per_90".into(), weight: 0.5 },
            MetricWeight { metric_name: "tackles_completed_per_90".into(), weight: 0.5 },
        ];

        let result = build_dual_result_batch(
            &filtered, pct,
            Some(&ip_metrics), Some(&op_metrics),
            None,
        ).unwrap();

        // goals_per_90 appears in both IP and OP but should only appear once in display
        let schema = result.schema();
        let goals_count = schema.fields().iter()
            .filter(|f| f.name() == "goals_per_90")
            .count();
        assert_eq!(goals_count, 1, "goals_per_90 should appear once, not duplicated");
    }
}
