use arrow::array::{Array, Float64Array, Int32Array, Int64Array};
use arrow::datatypes::{DataType, Field, Schema};
use arrow::record_batch::RecordBatch;
use std::collections::HashMap;
use std::sync::Arc;

use crate::archetype_loader::MetricWeight;
use crate::league_strength;
use crate::scoring::{compute_cost_pct_array, compute_quality_score, compute_value_score};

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
    appearances_start: usize,
    appearances_sub: usize,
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
        appearances_start: schema
            .index_of("appearances_start")
            .map_err(|_| "filtered batch missing 'appearances_start'".to_string())?,
        appearances_sub: schema
            .index_of("appearances_sub")
            .map_err(|_| "filtered batch missing 'appearances_sub'".to_string())?,
    })
}

// ── Single-archetype result builder ────────────────────────────────────

pub fn build_result_batch(
    filtered: &RecordBatch,
    percentiles: &RecordBatch,
    archetype_metrics: &[MetricWeight],
) -> Result<RecordBatch, String> {
    let ids = resolve_identity_indices(&filtered.schema())?;
    let num_rows = filtered.num_rows();

    let filtered_uids = downcast_uid_array(filtered, ids.uid)?;
    let pct_map = build_uid_index_map(percentiles)?;

    let pct_metric_indices: Vec<usize> = archetype_metrics
        .iter()
        .map(|m| {
            percentiles
                .schema()
                .index_of(&m.metric_name)
                .map_err(|_| {
                    format!(
                        "Metric '{}' (from archetype definition) not found in percentiles schema",
                        m.metric_name
                    )
                })
        })
        .collect::<Result<Vec<_>, String>>()?;

    let raw_metric_indices: Vec<Option<usize>> = archetype_metrics
        .iter()
        .map(|m| filtered.schema().index_of(&m.metric_name).ok())
        .collect();

    let cost_pcts = compute_cost_pct_array(filtered);

    let mut quality_builder = arrow::array::Float64Builder::with_capacity(num_rows);
    let mut value_builder = arrow::array::Float64Builder::with_capacity(num_rows);
    let mut pct_metric_builders: Vec<arrow::array::Float64Builder> = (0..archetype_metrics.len())
        .map(|_| arrow::array::Float64Builder::with_capacity(num_rows))
        .collect();
    let mut raw_metric_builders: Vec<arrow::array::Float64Builder> = (0..archetype_metrics.len())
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
        let division_str = read_str_at(filtered, ids.division, row);
        let league_mult = league_strength::multiplier(division_str);
        let quality = quality * league_mult;
        let value = compute_value_score(quality, cost_pcts.value(row));
        quality_builder.append_value(quality);
        value_builder.append_value(value);
        mult_builder.append_value(league_mult);

        for (i, &col_idx) in pct_metric_indices.iter().enumerate() {
            pct_metric_builders[i].append_value(read_f64_at(percentiles, col_idx, p_row));
        }
        for (i, &raw_idx) in raw_metric_indices.iter().enumerate() {
            match raw_idx {
                Some(idx) => {
                    let raw_col = filtered.column(idx);
                    if raw_col.is_null(row) {
                        raw_metric_builders[i].append_null();
                    } else {
                        raw_metric_builders[i].append_value(read_f64_at(filtered, idx, row));
                    }
                }
                None => {
                    let col_idx = pct_metric_indices[i];
                    raw_metric_builders[i].append_value(read_f64_at(percentiles, col_idx, p_row));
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
        Field::new("appearances_start", DataType::Int32, false),
        Field::new("appearances_sub", DataType::Int32, false),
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
        filtered.column(ids.appearances_start).clone(),
        filtered.column(ids.appearances_sub).clone(),
        Arc::new(quality_builder.finish()),
        Arc::new(value_builder.finish()),
        Arc::new(mult_builder.finish()),
    ];

    for (i, mw) in archetype_metrics.iter().enumerate() {
        fields.push(Field::new(&mw.metric_name, DataType::Float64, true));
        columns.push(Arc::new(raw_metric_builders[i].finish()));
        fields.push(Field::new(
            &format!("{}_pct", mw.metric_name),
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
) -> Result<RecordBatch, String> {
    let ids = resolve_identity_indices(&filtered.schema())?;
    let num_rows = filtered.num_rows();

    let filtered_uids = downcast_uid_array(filtered, ids.uid)?;
    let pct_map = build_uid_index_map(percentiles)?;
    let cost_pcts = compute_cost_pct_array(filtered);

    // ── Resolve metric column indices for each archetype ──────────────
    let ip_pct_indices: Option<Vec<usize>> = ip_metrics
        .map(|m| {
            m.iter()
                .map(|mw| {
                    percentiles
                        .schema()
                        .index_of(&mw.metric_name)
                        .map_err(|_| {
                            format!(
                                "In-Possession metric '{}' not found in percentiles",
                                mw.metric_name
                            )
                        })
                })
                .collect::<Result<Vec<_>, String>>()
        })
        .transpose()?;

    let ip_raw_indices: Option<Vec<Option<usize>>> = ip_metrics
        .map(|m| {
            m.iter()
                .map(|mw| filtered.schema().index_of(&mw.metric_name).ok())
                .collect()
        });

    let op_pct_indices: Option<Vec<usize>> = op_metrics
        .map(|m| {
            m.iter()
                .map(|mw| {
                    percentiles
                        .schema()
                        .index_of(&mw.metric_name)
                        .map_err(|_| {
                            format!(
                                "Out-of-Possession metric '{}' not found in percentiles",
                                mw.metric_name
                            )
                        })
                })
                .collect::<Result<Vec<_>, String>>()
        })
        .transpose()?;

    let op_raw_indices: Option<Vec<Option<usize>>> = op_metrics
        .map(|m| {
            m.iter()
                .map(|mw| filtered.schema().index_of(&mw.metric_name).ok())
                .collect()
        });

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
        let division_str = read_str_at(filtered, ids.division, row);
        let league_mult = league_strength::multiplier(division_str);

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

    // ── Build metric columns ──────────────────────────────────────────
    let ip_count = ip_metrics.map_or(0, |m| m.len());
    let op_count = op_metrics.map_or(0, |m| m.len());

    let mut ip_raw_builders: Vec<arrow::array::Float64Builder> = (0..ip_count)
        .map(|_| arrow::array::Float64Builder::with_capacity(num_rows))
        .collect();
    let mut ip_pct_builders: Vec<arrow::array::Float64Builder> = (0..ip_count)
        .map(|_| arrow::array::Float64Builder::with_capacity(num_rows))
        .collect();
    let mut op_raw_builders: Vec<arrow::array::Float64Builder> = (0..op_count)
        .map(|_| arrow::array::Float64Builder::with_capacity(num_rows))
        .collect();
    let mut op_pct_builders: Vec<arrow::array::Float64Builder> = (0..op_count)
        .map(|_| arrow::array::Float64Builder::with_capacity(num_rows))
        .collect();

    for row in 0..num_rows {
        let uid = filtered_uids.value(row);
        let &p_row = pct_map.get(&uid).expect("uid in pct_map");

        if let Some(ref indices) = ip_raw_indices {
            for (i, idx_opt) in indices.iter().enumerate() {
                match *idx_opt {
                    Some(idx) => {
                        let col = filtered.column(idx);
                        if col.is_null(row) {
                            ip_raw_builders[i].append_null();
                        } else {
                            ip_raw_builders[i].append_value(read_f64_at(filtered, idx, row));
                        }
                    }
                    None => {
                        if let Some(ref pct_indices) = ip_pct_indices {
                            ip_raw_builders[i].append_value(read_f64_at(percentiles, pct_indices[i], p_row));
                        } else {
                            ip_raw_builders[i].append_null();
                        }
                    }
                }
            }
        }
        if let Some(ref indices) = ip_pct_indices {
            for (i, &idx) in indices.iter().enumerate() {
                ip_pct_builders[i].append_value(read_f64_at(percentiles, idx, p_row));
            }
        }
        if let Some(ref indices) = op_raw_indices {
            for (i, idx_opt) in indices.iter().enumerate() {
                match *idx_opt {
                    Some(idx) => {
                        let col = filtered.column(idx);
                        if col.is_null(row) {
                            op_raw_builders[i].append_null();
                        } else {
                            op_raw_builders[i].append_value(read_f64_at(filtered, idx, row));
                        }
                    }
                    None => {
                        if let Some(ref pct_indices) = op_pct_indices {
                            op_raw_builders[i].append_value(read_f64_at(percentiles, pct_indices[i], p_row));
                        } else {
                            op_raw_builders[i].append_null();
                        }
                    }
                }
            }
        }
        if let Some(ref indices) = op_pct_indices {
            for (i, &idx) in indices.iter().enumerate() {
                op_pct_builders[i].append_value(read_f64_at(percentiles, idx, p_row));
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
        Field::new("appearances_start", DataType::Int32, false),
        Field::new("appearances_sub", DataType::Int32, false),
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
        filtered.column(ids.appearances_start).clone(),
        filtered.column(ids.appearances_sub).clone(),
        Arc::new(quality_ip_builder.finish()),
        Arc::new(value_ip_builder.finish()),
        Arc::new(quality_op_builder.finish()),
        Arc::new(value_op_builder.finish()),
        Arc::new(mult_builder.finish()),
    ];

    // In-Possession metric columns
    if let Some(ref metrics) = ip_metrics {
        for (i, mw) in metrics.iter().enumerate() {
            fields.push(Field::new(
                &format!("ip_{}", mw.metric_name),
                DataType::Float64,
                true,
            ));
            columns.push(Arc::new(ip_raw_builders[i].finish()));
            fields.push(Field::new(
                &format!("ip_{}_pct", mw.metric_name),
                DataType::Float64,
                true,
            ));
            columns.push(Arc::new(ip_pct_builders[i].finish()));
        }
    }

    // Out-of-Possession metric columns
    if let Some(ref metrics) = op_metrics {
        for (i, mw) in metrics.iter().enumerate() {
            fields.push(Field::new(
                &format!("op_{}", mw.metric_name),
                DataType::Float64,
                true,
            ));
            columns.push(Arc::new(op_raw_builders[i].finish()));
            fields.push(Field::new(
                &format!("op_{}_pct", mw.metric_name),
                DataType::Float64,
                true,
            ));
            columns.push(Arc::new(op_pct_builders[i].finish()));
        }
    }

    let schema = Arc::new(Schema::new(fields));
    RecordBatch::try_new(schema, columns)
        .map_err(|e| format!("Failed to construct dual result RecordBatch: {e}"))
}

// ── Helpers ────────────────────────────────────────────────────────────

fn downcast_uid_array<'a>(batch: &'a RecordBatch, idx: usize) -> Result<&'a Int64Array, String> {
    batch
        .column(idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .ok_or_else(|| "uid column is not Int64".to_string())
}

fn build_uid_index_map(batch: &RecordBatch) -> Result<HashMap<i64, usize>, String> {
    let uid_arr = batch
        .column(0)
        .as_any()
        .downcast_ref::<Int64Array>()
        .ok_or("uid column (col 0) is not Int64")?;
    Ok((0..batch.num_rows())
        .map(|i| (uid_arr.value(i), i))
        .collect())
}

fn read_f64_at(batch: &RecordBatch, col_idx: usize, row: usize) -> f64 {
    let col = batch.column(col_idx);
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
        DataType::Int64 => col
            .as_any()
            .downcast_ref::<Int64Array>()
            .expect("Int64Array expected")
            .value(row) as f64,
        _ => 0.0,
    }
}

fn read_str_at<'a>(batch: &'a RecordBatch, col_idx: usize, row: usize) -> &'a str {
    let col = batch.column(col_idx);
    if col.is_null(row) {
        return "";
    }
    col.as_any()
        .downcast_ref::<arrow::array::StringArray>()
        .map(|arr| arr.value(row))
        .unwrap_or("")
}
