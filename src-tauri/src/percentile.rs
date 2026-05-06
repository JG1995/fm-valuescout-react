use arrow::array::{Array, Float64Array, Float64Builder, Int32Array};
use arrow::datatypes::{DataType, Field, Schema};
use arrow::record_batch::RecordBatch;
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

fn extract_f64_values(array: &dyn Array) -> Vec<f64> {
    match array.data_type() {
        DataType::Int32 => array
            .as_any()
            .downcast_ref::<Int32Array>()
            .expect("Int32Array expected")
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
