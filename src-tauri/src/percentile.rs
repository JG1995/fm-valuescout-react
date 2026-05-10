use arrow::array::{
    Array, BooleanArray, BooleanBuilder, Float64Array, Float64Builder, Int32Array, Int64Array,
    ListArray, StringArray,
};
use arrow::compute::filter_record_batch;
use arrow::datatypes::{DataType, Field, Schema};
use arrow::record_batch::RecordBatch;
use std::collections::HashMap;
use std::sync::Arc;

pub const DEFAULT_INVERT_COLUMNS: &[&str] = &[
    "minutes_per_goal",
    "minutes_per_assist",
    "minutes_per_goal_or_assist",
    "goals_conceded",
    "goals_conceded_per_90",
    "fouls_made",
    "fouls_made_per_90",
    "yellow_cards",
    "yellow_cards_per_90",
    "red_cards",
    "red_cards_per_90",
    "offsides",
    "offsides_per_90",
    "mistakes_leading_to_goal",
    "mistakes_leading_to_goal_per_90",
    "possession_lost",
    "possession_lost_per_90",
    "headers_lost",
    "headers_lost_per_90",
];

pub fn compute_percentiles(
    batch: &RecordBatch,
    pool: &RecordBatch,
    invert_columns: &[&str],
) -> RecordBatch {
    let schema = batch.schema();
    let num_rows = batch.num_rows();
    let num_cols = schema.fields().len();

    let cutoff = schema
        .index_of("goals")
        .expect("schema must have 'goals' column");

    let mut columns: Vec<Arc<dyn Array>> = Vec::with_capacity(num_cols);
    let mut new_fields: Vec<Field> = Vec::with_capacity(num_cols);

    for col_idx in 0..num_cols {
        let field = schema.field(col_idx);
        let col_name = field.name();

        if col_idx < cutoff {
            new_fields.push(field.clone());
            columns.push(batch.column(col_idx).clone());
            continue;
        }

        new_fields.push(Field::new(col_name, DataType::Float64, true));

        let pool_array = pool.column(col_idx);
        let batch_array = batch.column(col_idx);

        let mut pool_values = extract_f64_values(pool_array);
        pool_values.sort_unstable_by(|a, b| {
            a.partial_cmp(b)
                .unwrap_or(std::cmp::Ordering::Equal)
        });

        let pool_len = pool_values.len();
        let mut builder = Float64Builder::with_capacity(num_rows);

        if pool_len <= 1 || pool_values.first() == pool_values.last() {
            for _ in 0..num_rows {
                builder.append_value(50.0);
            }
            columns.push(Arc::new(builder.finish()));
            continue;
        }

        let invert = invert_columns.contains(&col_name.as_str());

        for row in 0..num_rows {
            let val = if batch_array.is_null(row) {
                0.0
            } else {
                get_f64(batch_array, row)
            };

            if val.is_nan() {
                builder.append_null();
                continue;
            }

            let mut pct = percentile_rank(&pool_values, val);

            if invert {
                pct = 100.0 - pct;
            }

            builder.append_value(pct);
        }

        columns.push(Arc::new(builder.finish()));
    }

    let new_schema = Arc::new(Schema::new(new_fields));
    RecordBatch::try_new(new_schema, columns)
        .expect("percentile batch schema should match columns")
}

/// Filter a batch to rows whose `positions_list` contains a given position token.
/// The position string is normalized via `parse_positions` first, so callers
/// can pass e.g. `"AM (C)"` or `"AM_C"` interchangeably.
pub fn filter_by_position(batch: &RecordBatch, position: &str) -> RecordBatch {
    let mask = build_position_mask(batch, position);
    filter_record_batch(batch, &mask).expect("filter_by_position should succeed")
}

/// Filter a batch to rows whose `positions_list` contains ANY of the given
/// position tokens. Uses OR-logic across positions.
pub fn filter_by_positions(batch: &RecordBatch, positions: &[String]) -> RecordBatch {
    if positions.is_empty() {
        return batch.clone();
    }
    let mut mask: Option<BooleanArray> = None;
    for pos in positions {
        let pos_mask = build_position_mask(batch, pos);
        mask = match mask {
            Some(existing) => {
                let mut builder = BooleanBuilder::with_capacity(batch.num_rows());
                for i in 0..batch.num_rows() {
                    builder.append_value(existing.value(i) || pos_mask.value(i));
                }
                Some(builder.finish())
            }
            None => Some(pos_mask),
        };
    }
    let final_mask = mask.unwrap_or_else(|| {
        let mut b = BooleanBuilder::with_capacity(batch.num_rows());
        for _ in 0..batch.num_rows() {
            b.append_value(false);
        }
        b.finish()
    });
    filter_record_batch(batch, &final_mask).expect("filter_by_positions should succeed")
}

/// Filter to rows whose positions_list contains ALL of the given position
/// tokens. Uses AND-logic across positions (unlike filter_by_positions which
/// uses OR-logic).
pub fn filter_by_all_positions(batch: &RecordBatch, positions: &[String]) -> RecordBatch {
    if positions.is_empty() {
        return batch.clone();
    }
    let mut mask: Option<BooleanArray> = None;
    for pos in positions {
        let pos_mask = build_position_mask(batch, pos);
        mask = match mask {
            Some(existing) => {
                let mut builder = BooleanBuilder::with_capacity(batch.num_rows());
                for i in 0..batch.num_rows() {
                    builder.append_value(existing.value(i) && pos_mask.value(i));
                }
                Some(builder.finish())
            }
            None => Some(pos_mask),
        };
    }
    let final_mask = mask.unwrap_or_else(|| {
        let mut b = BooleanBuilder::with_capacity(batch.num_rows());
        for _ in 0..batch.num_rows() {
            b.append_value(false);
        }
        b.finish()
    });
    filter_record_batch(batch, &final_mask).expect("filter_by_all_positions should succeed")
}

/// Compute per-position percentiles for every unique position token found in
/// the `positions_list` column. Pools with fewer than 2 players are skipped.
///
/// Each entry is produced by filtering the full batch to players who can play
/// that position, then running `compute_percentiles` with that filtered batch
/// as both the batch and the pool.
pub fn compute_percentiles_by_position(
    batch: &RecordBatch,
    invert_columns: &[&str],
) -> HashMap<String, RecordBatch> {
    let mut result = HashMap::new();

    let col_idx = batch
        .schema()
        .index_of("positions_list")
        .expect("compute_percentiles_by_position: schema must have 'positions_list' column");
    let list_array = batch
        .column(col_idx)
        .as_any()
        .downcast_ref::<ListArray>()
        .expect("ListArray expected");
    let values = list_array
        .values()
        .as_any()
        .downcast_ref::<StringArray>()
        .expect("StringArray expected");
    let offsets: &[i32] = list_array.offsets().as_ref();

    let mut unique_positions: Vec<String> = Vec::new();
    for row in 0..batch.num_rows() {
        let start = offsets[row] as usize;
        let end = offsets[row + 1] as usize;
        for i in start..end {
            let token = values.value(i);
            if !unique_positions.contains(&token.to_string()) {
                unique_positions.push(token.to_string());
            }
        }
    }
    unique_positions.sort();

    for token in &unique_positions {
        let mask = build_position_mask(batch, token);
        let filtered = filter_record_batch(batch, &mask).expect("filter should succeed");

        if filtered.num_rows() < 2 {
            continue;
        }

        let pct = compute_percentiles(&filtered, &filtered, invert_columns);
        result.insert(token.clone(), pct);
    }

    result
}

/// Build a boolean mask indicating which rows in `batch` have `positions_list`
/// containing the given position (after normalization via `parse_positions`).
fn build_position_mask(batch: &RecordBatch, position: &str) -> BooleanArray {
    let target = crate::parsers::parse_positions(position);
    let target = target.first().cloned().unwrap_or_default();

    if target.is_empty() {
        let mut builder = BooleanBuilder::with_capacity(batch.num_rows());
        for _ in 0..batch.num_rows() {
            builder.append_value(false);
        }
        return builder.finish();
    }

    let col_idx = batch
        .schema()
        .index_of("positions_list")
        .expect("build_position_mask: schema must have 'positions_list' column");
    let list_array = batch
        .column(col_idx)
        .as_any()
        .downcast_ref::<ListArray>()
        .expect("ListArray expected");
    let values = list_array
        .values()
        .as_any()
        .downcast_ref::<StringArray>()
        .expect("StringArray expected");
    let offsets: &[i32] = list_array.offsets().as_ref();

    let mut builder = BooleanBuilder::with_capacity(batch.num_rows());
    for row in 0..batch.num_rows() {
        let start = offsets[row] as usize;
        let end = offsets[row + 1] as usize;
        let mut found = false;
        for i in start..end {
            if values.value(i) == target {
                found = true;
                break;
            }
        }
        builder.append_value(found);
    }
    builder.finish()
}

fn extract_f64_values(array: &dyn Array) -> Vec<f64> {
    match array.data_type() {
        DataType::Int32 => array
            .as_any()
            .downcast_ref::<Int32Array>()
            .expect("Int32Array expected")
            .iter()
            .map(|v| v.unwrap_or(0) as f64)
            .collect(),
        DataType::Int64 => array
            .as_any()
            .downcast_ref::<Int64Array>()
            .expect("Int64Array expected")
            .iter()
            .map(|v| v.unwrap_or(0) as f64)
            .collect(),
        DataType::Float64 => array
            .as_any()
            .downcast_ref::<Float64Array>()
            .expect("Float64Array expected")
            .iter()
            .map(|v| v.unwrap_or(0.0))
            .filter(|v| !v.is_nan())
            .collect(),
        _ => vec![],
    }
}

fn get_f64(array: &dyn Array, index: usize) -> f64 {
    match array.data_type() {
        DataType::Int32 => array
            .as_any()
            .downcast_ref::<Int32Array>()
            .expect("Int32Array expected")
            .value(index) as f64,
        DataType::Int64 => array
            .as_any()
            .downcast_ref::<Int64Array>()
            .expect("Int64Array expected")
            .value(index) as f64,
        DataType::Float64 => array
            .as_any()
            .downcast_ref::<Float64Array>()
            .expect("Float64Array expected")
            .value(index),
        _ => f64::NAN,
    }
}

pub(crate) fn percentile_rank(sorted_pool: &[f64], value: f64) -> f64 {
    let len = sorted_pool.len();
    if len <= 1 {
        return 50.0;
    }
    let idx = sorted_pool.partition_point(|probe| *probe < value);
    let idx = idx.min(len - 1);
    (idx as f64 / (len - 1) as f64) * 100.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rank_below_min() {
        let pool = vec![10.0, 20.0, 30.0];
        assert_eq!(percentile_rank(&pool, 5.0), 0.0);
    }

    #[test]
    fn rank_above_max() {
        let pool = vec![10.0, 20.0, 30.0];
        assert_eq!(percentile_rank(&pool, 100.0), 100.0);
    }

    #[test]
    fn rank_exact_match() {
        let pool = vec![10.0, 20.0, 30.0, 40.0, 50.0];
        assert_eq!(percentile_rank(&pool, 30.0), 50.0);
    }

    #[test]
    fn rank_between() {
        let pool = vec![10.0, 20.0, 30.0, 40.0];
        let result = percentile_rank(&pool, 25.0);
        let expected = (2.0_f64 / 3.0) * 100.0;
        assert!((result - expected).abs() < 1e-12, "got {result}, expected {expected}");
    }

    #[test]
    fn rank_ties_bottom() {
        let pool = vec![5.0, 5.0, 10.0, 10.0, 20.0];
        assert_eq!(percentile_rank(&pool, 5.0), 0.0);
    }

    #[test]
    fn rank_ties_middle() {
        let pool = vec![5.0, 5.0, 10.0, 10.0, 20.0];
        assert_eq!(percentile_rank(&pool, 10.0), 50.0);
    }

    #[test]
    fn rank_single_element() {
        let pool = vec![42.0];
        assert_eq!(percentile_rank(&pool, 100.0), 50.0);
    }

    #[test]
    fn rank_empty() {
        let pool = vec![];
        assert_eq!(percentile_rank(&pool, 100.0), 50.0);
    }
}
