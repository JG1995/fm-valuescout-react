use arrow::array::{Array, Float64Array, Int32Array, Int64Array, Int8Array, ListBuilder, StringArray, StringBuilder};
use arrow::datatypes::DataType;
use arrow::record_batch::RecordBatch;
use fm_valuescout::data::ingest::ingest_csv;
use fm_valuescout::analysis::percentile::{
    compute_percentiles, compute_percentiles_by_position, filter_by_position, DEFAULT_INVERT_COLUMNS,
};
use fm_valuescout::data::schema::player_schema;
use std::sync::Arc;

const CSV_PATH: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../docs/notes/test-files/Test_CSV_2026_04_29.csv"
);

fn default_batch(n: usize) -> RecordBatch {
    let schema = Arc::new(player_schema());
    let fields = schema.fields();
    let mut columns: Vec<Arc<dyn Array>> = Vec::with_capacity(fields.len());

    for field in fields.iter() {
        columns.push(match field.data_type() {
            DataType::Int64 => Arc::new(Int64Array::from(vec![0i64; n])),
            DataType::Int32 => Arc::new(Int32Array::from(vec![0; n])),
            DataType::Int8 => Arc::new(Int8Array::from(vec![0i8; n])),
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

// ---------------------------------------------------------------------------
// filter_by_position tests
// ---------------------------------------------------------------------------

fn uid_arr(batch: &RecordBatch) -> &Int64Array {
    get_column(batch, "uid")
        .as_any()
        .downcast_ref::<Int64Array>()
        .expect("uid column must be Int64Array")
}

fn has_uid(batch: &RecordBatch, uid: i64) -> bool {
    let arr = uid_arr(batch);
    (0..batch.num_rows()).any(|i| arr.value(i) == uid)
}

fn load_batch() -> RecordBatch {
    ingest_csv(CSV_PATH, 0).expect("test CSV should load")
}

#[test]
fn test_filter_by_position_gk() {
    let batch = load_batch();
    let filtered = filter_by_position(&batch, "GK");

    assert!(has_uid(&filtered, 71101334), "Trubin should be in GK");
    assert!(!has_uid(&filtered, 29179241), "Haaland should not be in GK");
    assert_eq!(
        filtered.num_rows(),
        14,
        "expected 14 GKs in test CSV"
    );
}

#[test]
fn test_filter_by_position_normalizes_input() {
    let batch = load_batch();
    let filtered_direct = filter_by_position(&batch, "AM_C");
    let filtered_parens = filter_by_position(&batch, "AM (C)");
    let filtered_compound = filter_by_position(&batch, "AM(C)");

    assert_eq!(filtered_direct.num_rows(), filtered_parens.num_rows());
    assert_eq!(filtered_parens.num_rows(), filtered_compound.num_rows());
}

#[test]
fn test_filter_by_position_no_match() {
    let batch = load_batch();
    let filtered = filter_by_position(&batch, "XX");
    assert_eq!(filtered.num_rows(), 0);
}

// ---------------------------------------------------------------------------
// compute_percentiles_by_position tests
// ---------------------------------------------------------------------------

#[test]
fn test_percentiles_by_position_has_expected_keys() {
    let batch = load_batch();
    let map = compute_percentiles_by_position(&batch, DEFAULT_INVERT_COLUMNS);

    assert!(
        map.contains_key("GK"),
        "map should contain 'GK'"
    );
    assert!(
        map.contains_key("ST"),
        "map should contain 'ST'"
    );
    assert!(
        map.contains_key("D_C"),
        "map should contain 'D_C'"
    );
    assert!(
        map.contains_key("DM"),
        "map should contain 'DM'"
    );
}

#[test]
fn test_percentiles_by_position_gk_has_correct_shape() {
    let batch = load_batch();
    let map = compute_percentiles_by_position(&batch, DEFAULT_INVERT_COLUMNS);

    let gk_pct = map
        .get("GK")
        .expect("GK position should have percentiles");

    assert_eq!(gk_pct.num_rows(), 14, "GK pool should have 14 rows");
    assert_eq!(
        gk_pct.num_columns(),
        batch.num_columns(),
        "percentile batch should have same column count"
    );

    let goals_idx = gk_pct.schema().index_of("goals").unwrap();
    assert_eq!(
        gk_pct.schema().field(goals_idx).data_type(),
        &DataType::Float64,
        "goals should be percentile-ranked (Float64)"
    );
}

#[test]
fn test_percentiles_by_position_metadata_pass_through() {
    let batch = load_batch();
    let map = compute_percentiles_by_position(&batch, DEFAULT_INVERT_COLUMNS);

    let gk_pct = map.get("GK").expect("GK position should exist");

    let uid = get_column(gk_pct, "uid")
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    let name = get_column(gk_pct, "name")
        .as_any()
        .downcast_ref::<StringArray>()
        .unwrap();

    assert_eq!(uid.value(0), 71101334, "first GK should be Trubin");
    assert_eq!(name.value(0), "Anatolii Trubin");
}

#[test]
fn test_percentiles_by_position_skips_tiny_pools() {
    // Verify that positions with <2 players are not in the map.
    // "ST" has 13+ raw occurrences, so it should be present.
    // No position in the test CSV has exactly 1 player, so this test
    // validates that the skip logic doesn't remove valid pools.
    let batch = load_batch();
    let map = compute_percentiles_by_position(&batch, DEFAULT_INVERT_COLUMNS);

    // Every position in the test CSV should have at least 2 players
    // after parsing, so all should be present. This confirms the
    // <2 check doesn't accidentally drop valid positions.
    assert!(map.len() >= 10, "expected at least 10 position pools");
    assert!(map.contains_key("GK"));
    assert!(map.contains_key("ST"));
    assert!(map.contains_key("D_C"));
    assert!(map.contains_key("DM"));
    assert!(map.contains_key("M_C"));
    assert!(map.contains_key("AM_C"));
    assert!(map.contains_key("AM_L"));
    assert!(map.contains_key("AM_R"));
    assert!(map.contains_key("WB_L"));
    assert!(map.contains_key("WB_R"));
}
