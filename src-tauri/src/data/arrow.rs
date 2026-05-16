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
    let uid_idx = batch.schema().index_of("uid").unwrap();
    let uid_arr = batch
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    let mut map = HashMap::with_capacity(batch.num_rows());
    for i in 0..batch.num_rows() {
        map.insert(uid_arr.value(i), i);
    }
    map
}

pub fn build_uid_set(batch: &RecordBatch) -> HashSet<i64> {
    let uid_idx = batch.schema().index_of("uid").unwrap();
    let uid_arr = batch
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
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
