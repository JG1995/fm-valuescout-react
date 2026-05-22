use arrow::array::{Array, Float64Array, Int32Array, Int64Array, Int8Array, ListArray, StringArray};
use arrow::datatypes::DataType;
use arrow::ipc::writer::StreamWriter;
use arrow::record_batch::RecordBatch;
use std::collections::{HashMap, HashSet};

// ── IPC serialization ────────────────────────────────────────────────────────

pub fn serialize_ipc(batch: &RecordBatch) -> Result<Vec<u8>, arrow::error::ArrowError> {
    let mut buffer = Vec::new();
    let mut writer = StreamWriter::try_new(&mut buffer, batch.schema().as_ref())?;
    writer.write(batch)?;
    writer.finish()?;
    Ok(buffer)
}

// ── Typed column readers ─────────────────────────────────────────────────────

pub fn read_str_at<'a>(batch: &'a RecordBatch, col_idx: usize, row: usize) -> &'a str {
    let col = batch.column(col_idx);
    if col.is_null(row) {
        return "";
    }
    col.as_any()
        .downcast_ref::<StringArray>()
        .map(|arr| arr.value(row))
        .unwrap_or("")
}

pub fn read_str_by_name<'a>(batch: &'a RecordBatch, col_name: &str, row: usize) -> Option<&'a str> {
    let idx = batch.schema().index_of(col_name).ok()?;
    let col = batch.column(idx);
    if col.is_null(row) {
        return None;
    }
    col.as_any()
        .downcast_ref::<StringArray>()
        .map(|a| a.value(row))
}

pub fn read_i32_at(batch: &RecordBatch, col_idx: usize, row: usize) -> i32 {
    let col = batch.column(col_idx);
    if col.is_null(row) {
        return 0;
    }
    col.as_any()
        .downcast_ref::<Int32Array>()
        .map(|a| a.value(row))
        .unwrap_or(0)
}

pub fn read_i32_by_name(batch: &RecordBatch, col_name: &str, row: usize) -> Option<i32> {
    let idx = batch.schema().index_of(col_name).ok()?;
    let col = batch.column(idx);
    if col.is_null(row) {
        return None;
    }
    col.as_any()
        .downcast_ref::<Int32Array>()
        .map(|a| a.value(row))
}

pub fn read_i64_at(batch: &RecordBatch, col_idx: usize, row: usize) -> i64 {
    let col = batch.column(col_idx);
    if col.is_null(row) {
        return 0;
    }
    col.as_any()
        .downcast_ref::<Int64Array>()
        .map(|a| a.value(row))
        .unwrap_or(0)
}

pub fn read_i64_by_name(batch: &RecordBatch, col_name: &str, row: usize) -> Option<i64> {
    let idx = batch.schema().index_of(col_name).ok()?;
    let col = batch.column(idx);
    if col.is_null(row) {
        return None;
    }
    col.as_any()
        .downcast_ref::<Int64Array>()
        .map(|a| a.value(row))
}

pub fn read_i8_at(batch: &RecordBatch, col_idx: usize, row: usize) -> i8 {
    let col = batch.column(col_idx);
    if col.is_null(row) {
        return 0;
    }
    col.as_any()
        .downcast_ref::<Int8Array>()
        .map(|a| a.value(row))
        .unwrap_or(0)
}

pub fn read_i8_by_name(batch: &RecordBatch, col_name: &str, row: usize) -> Option<i8> {
    let idx = batch.schema().index_of(col_name).ok()?;
    let col = batch.column(idx);
    if col.is_null(row) {
        return None;
    }
    col.as_any()
        .downcast_ref::<Int8Array>()
        .map(|a| a.value(row))
}

pub fn read_f64_at(batch: &RecordBatch, col_idx: usize, row: usize) -> f64 {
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

pub fn read_f64_by_name(batch: &RecordBatch, col_name: &str, row: usize) -> Option<f64> {
    let idx = batch.schema().index_of(col_name).ok()?;
    let col = batch.column(idx);
    if col.is_null(row) {
        return None;
    }
    col.as_any()
        .downcast_ref::<Float64Array>()
        .map(|a| a.value(row))
}

pub fn read_opt_i64_at(batch: &RecordBatch, col_idx: usize, row: usize) -> Option<i64> {
    let col = batch.column(col_idx);
    if col.is_null(row) {
        return None;
    }
    col.as_any()
        .downcast_ref::<Int64Array>()
        .map(|a| Some(a.value(row)))
        .unwrap_or(None)
}

pub fn read_string_list_col(batch: &RecordBatch, col_idx: usize, row: usize) -> Vec<String> {
    let col = batch.column(col_idx);
    let list = match col.as_any().downcast_ref::<ListArray>() {
        Some(l) => l,
        None => return vec![],
    };
    let values = match list.values().as_any().downcast_ref::<StringArray>() {
        Some(v) => v,
        None => return vec![],
    };
    let offsets = list.offsets();
    let start = offsets[row] as usize;
    let end = offsets[row + 1] as usize;
    (start..end).map(|i| values.value(i).to_string()).collect()
}

// ── UID map builders ─────────────────────────────────────────────────────────

pub fn downcast_uid_array<'a>(batch: &'a RecordBatch, idx: usize) -> Result<&'a Int64Array, String> {
    batch
        .column(idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .ok_or_else(|| "uid column is not Int64".to_string())
}

pub fn build_uid_map(batch: &RecordBatch) -> HashMap<i64, usize> {
    let uid_idx = match batch.schema().index_of("uid") {
        Ok(i) => i,
        Err(_) => return HashMap::new(),
    };
    let uid_arr = match batch
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
    {
        Some(arr) => arr,
        None => return HashMap::new(),
    };
    let mut map = HashMap::with_capacity(batch.num_rows());
    for i in 0..batch.num_rows() {
        map.insert(uid_arr.value(i), i);
    }
    map
}

pub fn build_uid_set(batch: &RecordBatch) -> HashSet<i64> {
    let uid_idx = match batch.schema().index_of("uid") {
        Ok(i) => i,
        Err(_) => return HashSet::new(),
    };
    let uid_arr = match batch
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
    {
        Some(arr) => arr,
        None => return HashSet::new(),
    };
    let mut set = HashSet::new();
    for i in 0..batch.num_rows() {
        set.insert(uid_arr.value(i));
    }
    set
}

pub fn build_pct_uid_maps(
    pct_by_pos: &HashMap<String, RecordBatch>,
) -> HashMap<String, HashMap<i64, usize>> {
    let mut result = HashMap::new();
    for (pos, batch) in pct_by_pos {
        result.insert(pos.clone(), build_uid_map(batch));
    }
    result
}

pub fn resolve_pct_row<'a>(
    position: &str,
    uid: i64,
    pct_by_pos_uid_maps: &'a HashMap<String, HashMap<i64, usize>>,
    all_uid_map: &'a HashMap<i64, usize>,
    pct_by_pos: &'a HashMap<String, RecordBatch>,
    pct_all: &'a RecordBatch,
) -> Option<(&'a RecordBatch, usize)> {
    if let Some(pos_map) = pct_by_pos_uid_maps.get(position) {
        if let Some(&row) = pos_map.get(&uid) {
            return pct_by_pos.get(position).map(|batch| (batch, row));
        }
    }
    all_uid_map
        .get(&uid)
        .map(|&row| (pct_all, row))
}

// ── Numeric extraction ───────────────────────────────────────────────────────

pub fn extract_f64_values(array: &dyn Array) -> Vec<f64> {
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

pub fn get_f64(array: &dyn Array, index: usize) -> f64 {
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

// ── Percentile rank ──────────────────────────────────────────────────────────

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
    use arrow::array::{Float64Array, Int32Array, Int64Array, Int8Array, ListBuilder, StringArray, StringBuilder};
    use arrow::datatypes::{DataType, Field, Schema};
    use std::sync::Arc;

    // ── percentile_rank ──────────────────────────────────────────────────

    #[test]
    fn percentile_rank_empty_pool() {
        assert_eq!(percentile_rank(&[], 5.0), 50.0);
    }

    #[test]
    fn percentile_rank_single_element() {
        assert_eq!(percentile_rank(&[5.0], 5.0), 50.0);
    }

    #[test]
    fn percentile_rank_two_elements_low() {
        assert_eq!(percentile_rank(&[1.0, 10.0], 1.0), 0.0);
    }

    #[test]
    fn percentile_rank_two_elements_high() {
        assert_eq!(percentile_rank(&[1.0, 10.0], 10.0), 100.0);
    }

    #[test]
    fn percentile_rank_three_elements() {
        let pool = vec![1.0, 5.0, 10.0];
        assert_eq!(percentile_rank(&pool, 1.0), 0.0);
        assert_eq!(percentile_rank(&pool, 5.0), 50.0);
        assert_eq!(percentile_rank(&pool, 10.0), 100.0);
    }

    #[test]
    fn percentile_rank_value_between_pool_elements() {
        // 3.0 in [1, 5, 10]: partition_point finds index 1 (1 < 3, 5 >= 3)
        assert_eq!(percentile_rank(&[1.0, 5.0, 10.0], 3.0), 50.0);
    }

    #[test]
    fn percentile_rank_all_same_values() {
        let pool = vec![5.0, 5.0, 5.0];
        // partition_point for 5.0 in [5,5,5] → all are NOT < 5 → idx = 0
        assert_eq!(percentile_rank(&pool, 5.0), 0.0);
    }

    #[test]
    fn percentile_rank_monotonicity() {
        let pool = vec![1.0, 2.0, 3.0, 4.0, 5.0];
        let r1 = percentile_rank(&pool, 2.0);
        let r2 = percentile_rank(&pool, 4.0);
        assert!(r1 <= r2, "percentile should be monotonic: {r1} > {r2}");
    }

    // ── read_str_at ─────────────────────────────────────────────────────

    #[test]
    fn read_str_at_valid() {
        let arr = Arc::new(StringArray::from(vec!["hello", "world"]));
        let batch = make_single_col_batch("s", arr);
        assert_eq!(read_str_at(&batch, 0, 0), "hello");
        assert_eq!(read_str_at(&batch, 0, 1), "world");
    }

    #[test]
    fn read_str_at_null_returns_empty() {
        let arr = Arc::new(StringArray::from(vec![Some("hello"), None]));
        let batch = make_single_col_batch("s", arr);
        assert_eq!(read_str_at(&batch, 0, 1), "");
    }

    // ── read_i32_at ─────────────────────────────────────────────────────

    #[test]
    fn read_i32_at_valid() {
        let arr = Arc::new(Int32Array::from(vec![10, 20]));
        let batch = make_single_col_batch("v", arr);
        assert_eq!(read_i32_at(&batch, 0, 0), 10);
        assert_eq!(read_i32_at(&batch, 0, 1), 20);
    }

    #[test]
    fn read_i32_at_null_returns_zero() {
        let arr = Arc::new(Int32Array::from(vec![Some(10), None]));
        let batch = make_single_col_batch("v", arr);
        assert_eq!(read_i32_at(&batch, 0, 1), 0);
    }

    // ── read_i64_at ─────────────────────────────────────────────────────

    #[test]
    fn read_i64_at_valid() {
        let arr = Arc::new(Int64Array::from(vec![100, 200]));
        let batch = make_single_col_batch("v", arr);
        assert_eq!(read_i64_at(&batch, 0, 0), 100);
        assert_eq!(read_i64_at(&batch, 0, 1), 200);
    }

    #[test]
    fn read_i64_at_null_returns_zero() {
        let arr = Arc::new(Int64Array::from(vec![Some(100), None]));
        let batch = make_single_col_batch("v", arr);
        assert_eq!(read_i64_at(&batch, 0, 1), 0);
    }

    // ── read_i8_at ──────────────────────────────────────────────────────

    #[test]
    fn read_i8_at_valid() {
        let arr = Arc::new(Int8Array::from(vec![1, 0]));
        let batch = make_single_col_batch("v", arr);
        assert_eq!(read_i8_at(&batch, 0, 0), 1);
        assert_eq!(read_i8_at(&batch, 0, 1), 0);
    }

    #[test]
    fn read_i8_at_null_returns_zero() {
        let arr = Arc::new(Int8Array::from(vec![Some(1), None]));
        let batch = make_single_col_batch("v", arr);
        assert_eq!(read_i8_at(&batch, 0, 1), 0);
    }

    // ── read_f64_at ─────────────────────────────────────────────────────

    #[test]
    fn read_f64_at_float64_column() {
        let arr = Arc::new(Float64Array::from(vec![1.5, 2.5]));
        let batch = make_single_col_batch("v", arr);
        assert!((read_f64_at(&batch, 0, 0) - 1.5).abs() < f64::EPSILON);
        assert!((read_f64_at(&batch, 0, 1) - 2.5).abs() < f64::EPSILON);
    }

    #[test]
    fn read_f64_at_int32_column_casts() {
        let arr = Arc::new(Int32Array::from(vec![10, 20]));
        let batch = make_single_col_batch("v", arr);
        assert!((read_f64_at(&batch, 0, 0) - 10.0).abs() < f64::EPSILON);
    }

    #[test]
    fn read_f64_at_int64_column_casts() {
        let arr = Arc::new(Int64Array::from(vec![100, 200]));
        let batch = make_single_col_batch("v", arr);
        assert!((read_f64_at(&batch, 0, 0) - 100.0).abs() < f64::EPSILON);
    }

    #[test]
    fn read_f64_at_null_returns_zero() {
        let arr = Arc::new(Float64Array::from(vec![Some(1.5), None]));
        let batch = make_single_col_batch("v", arr);
        assert!((read_f64_at(&batch, 0, 1)).abs() < f64::EPSILON);
    }

    #[test]
    fn read_f64_at_unsupported_type_returns_zero() {
        let arr = Arc::new(StringArray::from(vec!["a", "b"]));
        let batch = make_single_col_batch("v", arr);
        assert!((read_f64_at(&batch, 0, 0)).abs() < f64::EPSILON);
    }

    // ── read_opt_i64_at ─────────────────────────────────────────────────

    #[test]
    fn read_opt_i64_at_present() {
        let arr = Arc::new(Int64Array::from(vec![Some(100), None]));
        let batch = make_single_col_batch("v", arr);
        assert_eq!(read_opt_i64_at(&batch, 0, 0), Some(100));
        assert_eq!(read_opt_i64_at(&batch, 0, 1), None);
    }

    // ── read_str_by_name / read_i32_by_name / read_i64_by_name ──────────

    #[test]
    fn read_str_by_name_found() {
        let arr = Arc::new(StringArray::from(vec!["hello"]));
        let batch = make_single_col_batch("name", arr);
        assert_eq!(read_str_by_name(&batch, "name", 0), Some("hello"));
    }

    #[test]
    fn read_str_by_name_missing_column() {
        let arr = Arc::new(StringArray::from(vec!["hello"]));
        let batch = make_single_col_batch("name", arr);
        assert_eq!(read_str_by_name(&batch, "nonexistent", 0), None);
    }

    #[test]
    fn read_str_by_name_null_returns_none() {
        let arr = Arc::new(StringArray::from(vec![Some("x"), None]));
        let batch = make_single_col_batch("name", arr);
        assert_eq!(read_str_by_name(&batch, "name", 1), None);
    }

    #[test]
    fn read_i32_by_name_found() {
        let arr = Arc::new(Int32Array::from(vec![42]));
        let batch = make_single_col_batch("age", arr);
        assert_eq!(read_i32_by_name(&batch, "age", 0), Some(42));
    }

    #[test]
    fn read_i64_by_name_found() {
        let arr = Arc::new(Int64Array::from(vec![100000]));
        let batch = make_single_col_batch("transfer_value", arr);
        assert_eq!(read_i64_by_name(&batch, "transfer_value", 0), Some(100000));
    }

    // ── build_uid_map ───────────────────────────────────────────────────

    #[test]
    fn build_uid_map_basic() {
        let arr = Arc::new(Int64Array::from(vec![10, 20, 30]));
        let batch = make_single_col_batch("uid", arr);
        let map = build_uid_map(&batch);
        assert_eq!(map.len(), 3);
        assert_eq!(map[&10], 0);
        assert_eq!(map[&20], 1);
        assert_eq!(map[&30], 2);
    }

    #[test]
    fn build_uid_map_single_row() {
        let arr = Arc::new(Int64Array::from(vec![42]));
        let batch = make_single_col_batch("uid", arr);
        let map = build_uid_map(&batch);
        assert_eq!(map.len(), 1);
        assert_eq!(map[&42], 0);
    }

    // ── build_uid_set ───────────────────────────────────────────────────

    #[test]
    fn build_uid_set_basic() {
        let arr = Arc::new(Int64Array::from(vec![10, 20, 30]));
        let batch = make_single_col_batch("uid", arr);
        let set = build_uid_set(&batch);
        assert_eq!(set.len(), 3);
        assert!(set.contains(&10));
        assert!(set.contains(&20));
        assert!(set.contains(&30));
        assert!(!set.contains(&99));
    }

    // ── extract_f64_values ──────────────────────────────────────────────

    #[test]
    fn extract_f64_from_int32() {
        let arr = Int32Array::from(vec![1, 2, 3]);
        assert_eq!(extract_f64_values(&arr), vec![1.0, 2.0, 3.0]);
    }

    #[test]
    fn extract_f64_from_int64() {
        let arr = Int64Array::from(vec![100, 200]);
        assert_eq!(extract_f64_values(&arr), vec![100.0, 200.0]);
    }

    #[test]
    fn extract_f64_from_float64() {
        let arr = Float64Array::from(vec![1.5, 2.5]);
        assert_eq!(extract_f64_values(&arr), vec![1.5, 2.5]);
    }

    #[test]
    fn extract_f64_from_float64_filters_nan() {
        let arr = Float64Array::from(vec![Some(1.0), None, Some(f64::NAN)]);
        let vals = extract_f64_values(&arr);
        // Some(1.0) → 1.0 (kept), None → 0.0 (kept), Some(NaN) → NaN (filtered)
        assert_eq!(vals, vec![1.0, 0.0]);
    }

    #[test]
    fn extract_f64_unsupported_type_returns_empty() {
        let arr = StringArray::from(vec!["a", "b"]);
        assert!(extract_f64_values(&arr).is_empty());
    }

    // ── get_f64 ─────────────────────────────────────────────────────────

    #[test]
    fn get_f64_from_int32() {
        let arr = Int32Array::from(vec![10, 20]);
        assert!((get_f64(&arr, 0) - 10.0).abs() < f64::EPSILON);
    }

    #[test]
    fn get_f64_from_int64() {
        let arr = Int64Array::from(vec![100, 200]);
        assert!((get_f64(&arr, 1) - 200.0).abs() < f64::EPSILON);
    }

    #[test]
    fn get_f64_from_float64() {
        let arr = Float64Array::from(vec![1.5, 2.5]);
        assert!((get_f64(&arr, 0) - 1.5).abs() < f64::EPSILON);
    }

    #[test]
    fn get_f64_unsupported_returns_nan() {
        let arr = StringArray::from(vec!["a"]);
        assert!(get_f64(&arr, 0).is_nan());
    }

    // ── serialize_ipc round-trip ────────────────────────────────────────

    #[test]
    fn serialize_ipc_roundtrip() {
        let schema = Arc::new(Schema::new(vec![
            Field::new("uid", DataType::Int64, false),
            Field::new("value", DataType::Float64, true),
        ]));
        let batch = RecordBatch::try_new(
            schema,
            vec![
                Arc::new(Int64Array::from(vec![1, 2])),
                Arc::new(Float64Array::from(vec![Some(10.0), None])),
            ],
        )
        .unwrap();

        let bytes = serialize_ipc(&batch).unwrap();
        assert!(!bytes.is_empty());

        let cursor = std::io::Cursor::new(bytes);
        let reader = arrow::ipc::reader::StreamReader::try_new(cursor, None).unwrap();
        let read_batches: Vec<RecordBatch> = reader.collect::<Result<_, _>>().unwrap();
        assert_eq!(read_batches.len(), 1);
        assert_eq!(read_batches[0].num_rows(), 2);
    }

    // ── resolve_pct_row ─────────────────────────────────────────────────

    #[test]
    fn resolve_pct_row_position_match() {
        let pos_batch = make_uid_value_batch(&[42], &[75.0]);
        let all_batch = make_uid_value_batch(&[42, 99], &[50.0, 60.0]);

        let mut pct_by_pos = HashMap::new();
        pct_by_pos.insert("GK".to_string(), pos_batch.clone());
        let uid_map = build_uid_map(&pos_batch);
        let mut pct_by_pos_uid_maps = HashMap::new();
        pct_by_pos_uid_maps.insert("GK".to_string(), uid_map);
        let all_uid_map = build_uid_map(&all_batch);

        let result = resolve_pct_row("GK", 42, &pct_by_pos_uid_maps, &all_uid_map, &pct_by_pos, &all_batch);
        assert!(result.is_some());
        let (batch, row) = result.unwrap();
        assert_eq!(row, 0);
        assert_eq!(batch.num_rows(), 1, "should use position-specific batch");
    }

    #[test]
    fn resolve_pct_row_falls_back_to_all() {
        let all_batch = make_uid_value_batch(&[42, 99], &[50.0, 60.0]);
        let pct_by_pos = HashMap::new();
        let pct_by_pos_uid_maps = HashMap::new();
        let all_uid_map = build_uid_map(&all_batch);

        let result = resolve_pct_row("GK", 42, &pct_by_pos_uid_maps, &all_uid_map, &pct_by_pos, &all_batch);
        assert!(result.is_some());
        let (batch, row) = result.unwrap();
        assert_eq!(row, 0);
        assert_eq!(batch.num_rows(), 2, "should fall back to all batch");
    }

    #[test]
    fn resolve_pct_row_uid_not_found() {
        let all_batch = make_uid_value_batch(&[42, 99], &[50.0, 60.0]);
        let pct_by_pos = HashMap::new();
        let pct_by_pos_uid_maps = HashMap::new();
        let all_uid_map = build_uid_map(&all_batch);

        let result = resolve_pct_row("GK", 999, &pct_by_pos_uid_maps, &all_uid_map, &pct_by_pos, &all_batch);
        assert!(result.is_none());
    }

    #[test]
    fn resolve_pct_row_position_exists_but_uid_missing() {
        let pos_batch = make_uid_value_batch(&[10], &[75.0]);
        let all_batch = make_uid_value_batch(&[42, 99], &[50.0, 60.0]);

        let mut pct_by_pos = HashMap::new();
        pct_by_pos.insert("GK".to_string(), pos_batch.clone());
        let uid_map = build_uid_map(&pos_batch);
        let mut pct_by_pos_uid_maps = HashMap::new();
        pct_by_pos_uid_maps.insert("GK".to_string(), uid_map);
        let all_uid_map = build_uid_map(&all_batch);

        // uid 42 is not in the GK position batch, but is in the all batch
        let result = resolve_pct_row("GK", 42, &pct_by_pos_uid_maps, &all_uid_map, &pct_by_pos, &all_batch);
        assert!(result.is_some());
        let (batch, row) = result.unwrap();
        assert_eq!(batch.num_rows(), 2, "should fall back to all batch");
        assert_eq!(row, 0);
    }

    // ── read_string_list_col ────────────────────────────────────────────

    #[test]
    fn read_string_list_col_basic() {
        let mut builder = ListBuilder::new(StringBuilder::new());
        builder.values().append_value("GK");
        builder.append(true);
        builder.values().append_value("AM_L");
        builder.values().append_value("AM_R");
        builder.append(true);
        let list_arr = builder.finish();

        let schema = Arc::new(Schema::new(vec![
            Field::new("positions_list", DataType::List(Arc::new(Field::new("item", DataType::Utf8, true))), false),
        ]));
        let batch = RecordBatch::try_new(schema, vec![Arc::new(list_arr)]).unwrap();

        assert_eq!(read_string_list_col(&batch, 0, 0), vec!["GK"]);
        assert_eq!(read_string_list_col(&batch, 0, 1), vec!["AM_L", "AM_R"]);
    }

    #[test]
    fn read_string_list_col_non_list_returns_empty() {
        let arr = Arc::new(StringArray::from(vec!["GK"]));
        let batch = make_single_col_batch("pos", arr);
        assert!(read_string_list_col(&batch, 0, 0).is_empty());
    }

    // ── downcast_uid_array ──────────────────────────────────────────────

    #[test]
    fn downcast_uid_array_valid() {
        let arr = Arc::new(Int64Array::from(vec![1, 2]));
        let batch = make_single_col_batch("uid", arr);
        let result = downcast_uid_array(&batch, 0);
        assert!(result.is_ok());
        assert_eq!(result.unwrap().value(0), 1);
    }

    #[test]
    fn downcast_uid_array_wrong_type() {
        let arr = Arc::new(StringArray::from(vec!["a"]));
        let batch = make_single_col_batch("uid", arr);
        let result = downcast_uid_array(&batch, 0);
        assert!(result.is_err());
    }

    // ── build_pct_uid_maps ───────────────────────────────────────────────

    #[test]
    fn build_pct_uid_maps_multiple_positions() {
        let batch1 = make_uid_value_batch(&[10, 20], &[50.0, 60.0]);
        let batch2 = make_uid_value_batch(&[30], &[70.0]);

        let mut pct_by_pos = HashMap::new();
        pct_by_pos.insert("GK".to_string(), batch1);
        pct_by_pos.insert("ST".to_string(), batch2);

        let maps = build_pct_uid_maps(&pct_by_pos);
        assert_eq!(maps.len(), 2);
        assert!(maps.contains_key("GK"));
        assert!(maps.contains_key("ST"));
        assert_eq!(maps["GK"].len(), 2);
        assert_eq!(maps["ST"].len(), 1);
    }

    // ── Helpers ─────────────────────────────────────────────────────────

    fn make_single_col_batch(name: &str, arr: Arc<dyn Array>) -> RecordBatch {
        let field = Field::new(name, arr.data_type().clone(), true);
        let schema = Arc::new(Schema::new(vec![field]));
        RecordBatch::try_new(schema, vec![arr]).unwrap()
    }

    fn make_uid_value_batch(uids: &[i64], values: &[f64]) -> RecordBatch {
        let schema = Arc::new(Schema::new(vec![
            Field::new("uid", DataType::Int64, false),
            Field::new("goals", DataType::Float64, true),
        ]));
        RecordBatch::try_new(
            schema,
            vec![
                Arc::new(Int64Array::from(uids.to_vec())),
                Arc::new(Float64Array::from(values.to_vec())),
            ],
        )
        .unwrap()
    }
}
