use arrow::array::{Array, Float64Array, Int32Array, Int64Array, ListBuilder, StringArray, StringBuilder};
use arrow::datatypes::DataType;
use arrow::record_batch::RecordBatch;
use fm_valuescout::percentile::{compute_percentiles, DEFAULT_INVERT_COLUMNS};
use fm_valuescout::schema::player_schema;
use std::sync::Arc;

fn default_batch(n: usize) -> RecordBatch {
    let schema = Arc::new(player_schema());
    let fields = schema.fields();
    let mut columns: Vec<Arc<dyn Array>> = Vec::with_capacity(fields.len());

    for field in fields.iter() {
        columns.push(match field.data_type() {
            DataType::Int64 => Arc::new(Int64Array::from(vec![0i64; n])),
            DataType::Int32 => Arc::new(Int32Array::from(vec![0; n])),
            DataType::Float64 => Arc::new(Float64Array::from(vec![0.0; n])),
            DataType::Utf8 => Arc::new(StringArray::from(vec![""; n])),
            DataType::List(_) => {
                let mut builder = ListBuilder::new(StringBuilder::new());
                for _ in 0..n {
                    builder.append(true);
                }
                Arc::new(builder.finish())
            }
            other => panic!("unhandled type: {other:?}"),
        });
    }

    RecordBatch::try_new(schema, columns).unwrap()
}

fn with_column(batch: &RecordBatch, name: &str, array: Arc<dyn Array>) -> RecordBatch {
    let schema = batch.schema();
    let idx = schema.index_of(name).unwrap();
    let mut columns: Vec<Arc<dyn Array>> = batch.columns().to_vec();
    columns[idx] = array;
    RecordBatch::try_new(schema, columns).unwrap()
}

fn get_column<'a>(batch: &'a RecordBatch, name: &str) -> &'a dyn Array {
    let idx = batch.schema().index_of(name).unwrap();
    batch.column(idx).as_ref()
}

#[test]
fn schema_transformation() {
    let batch = default_batch(3);
    let result = compute_percentiles(&batch, &batch, &[]);
    let result_schema = result.schema();

    let uid_idx = result_schema.index_of("uid").unwrap();
    assert_eq!(result_schema.field(uid_idx).data_type(), &DataType::Int64);
    assert!(!result_schema.field(uid_idx).is_nullable());

    let name_idx = result_schema.index_of("name").unwrap();
    assert_eq!(result_schema.field(name_idx).data_type(), &DataType::Utf8);

    let goals_idx = result_schema.index_of("goals").unwrap();
    assert_eq!(
        result_schema.field(goals_idx).data_type(),
        &DataType::Float64
    );
    assert!(result_schema.field(goals_idx).is_nullable());

    let ratio_idx = result_schema.index_of("penalties_scored_ratio").unwrap();
    assert_eq!(
        result_schema.field(ratio_idx).data_type(),
        &DataType::Float64
    );
    assert!(result_schema.field(ratio_idx).is_nullable());

    assert_eq!(result_schema.fields().len(), player_schema().fields().len());
}

#[test]
fn metadata_columns_pass_through() {
    let mut batch = default_batch(2);
    batch = with_column(&batch, "uid", Arc::new(Int64Array::from(vec![42, 99])));
    batch = with_column(
        &batch,
        "name",
        Arc::new(StringArray::from(vec!["Messi", "Ronaldo"])),
    );
    batch = with_column(
        &batch,
        "positions",
        Arc::new(StringArray::from(vec!["AM RLC", "ST"])),
    );

    let result = compute_percentiles(&batch, &batch, &[]);

    let uid = get_column(&result, "uid")
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    assert_eq!(uid.value(0), 42);
    assert_eq!(uid.value(1), 99);

    let name = get_column(&result, "name")
        .as_any()
        .downcast_ref::<StringArray>()
        .unwrap();
    assert_eq!(name.value(0), "Messi");
    assert_eq!(name.value(1), "Ronaldo");

    let pos = get_column(&result, "positions")
        .as_any()
        .downcast_ref::<StringArray>()
        .unwrap();
    assert_eq!(pos.value(0), "AM RLC");
    assert_eq!(pos.value(1), "ST");
}

#[test]
fn known_percentile_values() {
    let mut batch = default_batch(3);
    batch = with_column(&batch, "uid", Arc::new(Int64Array::from(vec![1, 2, 3])));
    batch = with_column(
        &batch,
        "goals",
        Arc::new(Int32Array::from(vec![0, 5, 10])),
    );

    let result = compute_percentiles(&batch, &batch, &[]);

    let goals = get_column(&result, "goals")
        .as_any()
        .downcast_ref::<Float64Array>()
        .unwrap();

    assert_eq!(goals.value(0), 0.0);
    assert_eq!(goals.value(1), 50.0);
    assert_eq!(goals.value(2), 100.0);
}

#[test]
fn invert_lowers_values() {
    let mut batch = default_batch(3);
    batch = with_column(&batch, "uid", Arc::new(Int64Array::from(vec![1, 2, 3])));
    batch = with_column(
        &batch,
        "goals",
        Arc::new(Int32Array::from(vec![0, 0, 0])),
    );
    batch = with_column(
        &batch,
        "goals_conceded",
        Arc::new(Int32Array::from(vec![0, 5, 10])),
    );

    let result = compute_percentiles(&batch, &batch, DEFAULT_INVERT_COLUMNS);

    let conceded = get_column(&result, "goals_conceded")
        .as_any()
        .downcast_ref::<Float64Array>()
        .unwrap();

    assert!((conceded.value(0) - 100.0).abs() < f64::EPSILON);
    assert!((conceded.value(1) - 50.0).abs() < f64::EPSILON);
    assert!((conceded.value(2) - 0.0).abs() < f64::EPSILON);
}

#[test]
fn null_batch_value_ranks_as_zero() {
    let mut batch = default_batch(3);
    batch = with_column(&batch, "uid", Arc::new(Int64Array::from(vec![1, 2, 3])));
    batch = with_column(
        &batch,
        "penalties_scored_ratio",
        Arc::new(Float64Array::from(vec![None, Some(0.5), Some(0.75)])),
    );

    let result = compute_percentiles(&batch, &batch, &[]);

    let ratio = get_column(&result, "penalties_scored_ratio")
        .as_any()
        .downcast_ref::<Float64Array>()
        .unwrap();

    assert_eq!(ratio.value(0), 0.0);
    assert_eq!(ratio.value(1), 50.0);
    assert_eq!(ratio.value(2), 100.0);
}

#[test]
fn null_in_pool_counts_as_zero() {
    let mut batch = default_batch(3);
    batch = with_column(&batch, "uid", Arc::new(Int64Array::from(vec![1, 2, 3])));
    batch = with_column(
        &batch,
        "penalties_scored_ratio",
        Arc::new(Float64Array::from(vec![None, None, Some(0.75)])),
    );

    let result = compute_percentiles(&batch, &batch, &[]);

    let ratio = get_column(&result, "penalties_scored_ratio")
        .as_any()
        .downcast_ref::<Float64Array>()
        .unwrap();

    assert_eq!(ratio.value(0), 0.0);
    assert_eq!(ratio.value(1), 0.0);
    assert_eq!(ratio.value(2), 100.0);
}

#[test]
fn degenerate_all_identical_pool_returns_fifty() {
    let mut batch = default_batch(3);
    batch = with_column(&batch, "uid", Arc::new(Int64Array::from(vec![1, 2, 3])));
    batch = with_column(
        &batch,
        "goals",
        Arc::new(Int32Array::from(vec![5, 5, 5])),
    );

    let result = compute_percentiles(&batch, &batch, &[]);

    let goals = get_column(&result, "goals")
        .as_any()
        .downcast_ref::<Float64Array>()
        .unwrap();

    assert_eq!(goals.value(0), 50.0);
    assert_eq!(goals.value(1), 50.0);
    assert_eq!(goals.value(2), 50.0);
}
