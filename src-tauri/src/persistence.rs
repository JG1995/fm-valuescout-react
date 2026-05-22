use arrow::ipc::reader::StreamReader;
use arrow::record_batch::RecordBatch;
use serde::{de::DeserializeOwned, Serialize};
use std::io::Cursor;
use std::path::PathBuf;
use tauri::Manager;

pub fn app_data_path(app_handle: &tauri::AppHandle, filename: &str) -> Result<PathBuf, String> {
    app_handle
        .path()
        .app_data_dir()
        .map(|p| p.join(filename))
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))
}

pub fn load_json<T: DeserializeOwned>(path: &PathBuf) -> Vec<T> {
    if !path.exists() {
        return Vec::new();
    }
    let json = match std::fs::read_to_string(path) {
        Ok(s) => s,
        Err(_) => return Vec::new(),
    };
    serde_json::from_str(&json).unwrap_or_default()
}

pub fn save_json<T: Serialize>(path: &PathBuf, data: &[T]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("Failed to create dir: {e}"))?;
    }
    if data.is_empty() {
        if path.exists() {
            std::fs::remove_file(path).map_err(|e| e.to_string())?;
        }
        return Ok(());
    }
    let json = serde_json::to_string_pretty(data).map_err(|e| format!("Serialization error: {e}"))?;
    std::fs::write(path, json.as_bytes()).map_err(|e| format!("Write error: {e}"))?;
    Ok(())
}

pub fn delete_file(path: &PathBuf) -> Result<(), String> {
    if path.exists() {
        std::fs::remove_file(path).map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub fn save_record_batch(path: &PathBuf, batch: &RecordBatch) -> Result<(), String> {
    let bytes = crate::data::arrow::serialize_ipc(batch).map_err(|e| e.to_string())?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("Failed to create dir: {e}"))?;
    }
    std::fs::write(path, bytes).map_err(|e| format!("Write error: {e}"))
}

pub fn load_record_batch(path: &PathBuf) -> Result<Option<RecordBatch>, String> {
    if !path.exists() {
        return Ok(None);
    }
    let bytes = std::fs::read(path).map_err(|e| format!("Read error: {e}"))?;
    match StreamReader::try_new(Cursor::new(bytes), None) {
        Ok(reader) => {
            let batches: Vec<RecordBatch> = reader
                .collect::<Result<Vec<_>, _>>()
                .map_err(|e| format!("Arrow deserialization error: {e}"))?;
            Ok(batches.into_iter().next())
        }
        Err(_) => {
            let _ = std::fs::remove_file(path);
            Ok(None)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde::{Deserialize, Serialize};
    use std::fs;

    #[derive(Debug, Serialize, Deserialize, PartialEq)]
    struct Item {
        name: String,
        value: i32,
    }

    struct TempDir {
        path: PathBuf,
    }

    impl TempDir {
        fn new(prefix: &str) -> Self {
            let path = std::env::temp_dir().join(format!("{}_{}", prefix, std::process::id()));
            fs::create_dir_all(&path).unwrap();
            Self { path }
        }

        fn join(&self, name: &str) -> PathBuf {
            self.path.join(name)
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.path);
        }
    }

    // ── load_json ─────────────────────────────────────────────────────────

    #[test]
    fn load_json_nonexistent_file_returns_empty() {
        let tmp = TempDir::new("persistence_load_nonexist");
        let path = tmp.join("nope.json");
        let result: Vec<Item> = load_json(&path);
        assert!(result.is_empty());
    }

    #[test]
    fn load_json_valid_file_returns_parsed() {
        let tmp = TempDir::new("persistence_load_valid");
        let path = tmp.join("items.json");
        fs::write(&path, r#"[{"name":"a","value":1},{"name":"b","value":2}]"#).unwrap();
        let result: Vec<Item> = load_json(&path);
        assert_eq!(result, vec![
            Item { name: "a".into(), value: 1 },
            Item { name: "b".into(), value: 2 },
        ]);
    }

    #[test]
    fn load_json_invalid_json_returns_empty() {
        let tmp = TempDir::new("persistence_load_invalid");
        let path = tmp.join("bad.json");
        fs::write(&path, "not json at all").unwrap();
        let result: Vec<Item> = load_json(&path);
        assert!(result.is_empty());
    }

    #[test]
    fn load_json_empty_array_returns_empty() {
        let tmp = TempDir::new("persistence_load_empty_arr");
        let path = tmp.join("empty.json");
        fs::write(&path, "[]").unwrap();
        let result: Vec<Item> = load_json(&path);
        assert!(result.is_empty());
    }

    #[test]
    fn load_json_unreadable_file_returns_empty() {
        let tmp = TempDir::new("persistence_load_unread");
        let path = tmp.join("dir_not_file.json");
        // Create a directory where a file is expected → read_to_string fails
        fs::create_dir_all(&path).unwrap();
        let result: Vec<Item> = load_json(&path);
        assert!(result.is_empty());
    }

    // ── save_json ─────────────────────────────────────────────────────────

    #[test]
    fn save_json_writes_pretty_json() {
        let tmp = TempDir::new("persistence_save_write");
        let path = tmp.join("out.json");
        let items = vec![Item { name: "x".into(), value: 42 }];
        save_json(&path, &items).unwrap();
        let content = fs::read_to_string(&path).unwrap();
        assert!(content.contains("\"name\": \"x\""));
        assert!(content.contains("\"value\": 42"));
        // Verify round-trip
        let loaded: Vec<Item> = load_json(&path);
        assert_eq!(loaded, items);
    }

    #[test]
    fn save_json_empty_data_deletes_existing_file() {
        let tmp = TempDir::new("persistence_save_empty");
        let path = tmp.join("todelete.json");
        // Pre-create the file
        fs::write(&path, "something").unwrap();
        assert!(path.exists());
        save_json(&path, &[] as &[Item]).unwrap();
        assert!(!path.exists());
    }

    #[test]
    fn save_json_empty_data_no_existing_file_is_ok() {
        let tmp = TempDir::new("persistence_save_empty_noexist");
        let path = tmp.join("neverexisted.json");
        assert!(!path.exists());
        save_json(&path, &[] as &[Item]).unwrap();
        assert!(!path.exists());
    }

    #[test]
    fn save_json_creates_parent_directories() {
        let tmp = TempDir::new("persistence_save_dirs");
        let path = tmp.join("nested/deep/dir/out.json");
        let items = vec![Item { name: "y".into(), value: 7 }];
        save_json(&path, &items).unwrap();
        assert!(path.exists());
        let loaded: Vec<Item> = load_json(&path);
        assert_eq!(loaded, items);
    }

    #[test]
    fn save_json_overwrites_existing_content() {
        let tmp = TempDir::new("persistence_save_overwrite");
        let path = tmp.join("overwrite.json");
        let first = vec![Item { name: "old".into(), value: 1 }];
        let second = vec![Item { name: "new".into(), value: 2 }];
        save_json(&path, &first).unwrap();
        save_json(&path, &second).unwrap();
        let loaded: Vec<Item> = load_json(&path);
        assert_eq!(loaded, second);
    }

    // ── delete_file ───────────────────────────────────────────────────────

    #[test]
    fn delete_file_removes_existing_file() {
        let tmp = TempDir::new("persistence_delete_exist");
        let path = tmp.join("goner.json");
        fs::write(&path, "bye").unwrap();
        assert!(path.exists());
        delete_file(&path).unwrap();
        assert!(!path.exists());
    }

    #[test]
    fn delete_file_nonexistent_is_ok() {
        let tmp = TempDir::new("persistence_delete_noexist");
        let path = tmp.join("neverhere.json");
        assert!(!path.exists());
        delete_file(&path).unwrap();
    }

    // ── save + load round-trip ────────────────────────────────────────────

    #[test]
    fn save_then_load_round_trips_multiple_items() {
        let tmp = TempDir::new("persistence_roundtrip");
        let path = tmp.join("roundtrip.json");
        let items = vec![
            Item { name: "alpha".into(), value: 10 },
            Item { name: "beta".into(), value: 20 },
            Item { name: "gamma".into(), value: 30 },
        ];
        save_json(&path, &items).unwrap();
        let loaded: Vec<Item> = load_json(&path);
        assert_eq!(loaded, items);
    }

    #[test]
    fn save_empty_then_load_returns_empty() {
        let tmp = TempDir::new("persistence_empty_roundtrip");
        let path = tmp.join("empty_rt.json");
        // Write something first, then save empty → file deleted → load returns empty
        let items = vec![Item { name: "temp".into(), value: 0 }];
        save_json(&path, &items).unwrap();
        save_json(&path, &[] as &[Item]).unwrap();
        let loaded: Vec<Item> = load_json(&path);
        assert!(loaded.is_empty());
    }

    // ── save_record_batch / load_record_batch ─────────────────────────────

    #[test]
    fn save_and_load_record_batch_roundtrip() {
        use arrow::array::{Float64Array, Int64Array};
        use arrow::datatypes::{DataType, Field, Schema};
        use std::sync::Arc;

        let schema = Arc::new(Schema::new(vec![
            Field::new("uid", DataType::Int64, false),
            Field::new("value", DataType::Float64, true),
        ]));
        let batch = RecordBatch::try_new(
            schema,
            vec![
                Arc::new(Int64Array::from(vec![1, 2, 3])),
                Arc::new(Float64Array::from(vec![Some(10.0), None, Some(30.0)])),
            ],
        )
        .unwrap();

        let tmp = TempDir::new("persistence_arrow_rt");
        let path = tmp.join("data.arrow");
        save_record_batch(&path, &batch).unwrap();

        let loaded = load_record_batch(&path).unwrap().unwrap();
        assert_eq!(loaded.num_rows(), 3);
        assert_eq!(loaded.num_columns(), 2);
    }

    #[test]
    fn load_record_batch_nonexistent_returns_none() {
        let tmp = TempDir::new("persistence_arrow_noexist");
        let path = tmp.join("missing.arrow");
        let result = load_record_batch(&path).unwrap();
        assert!(result.is_none());
    }

    #[test]
    fn load_record_batch_corrupt_file_returns_none() {
        let tmp = TempDir::new("persistence_arrow_corrupt");
        let path = tmp.join("bad.arrow");
        fs::write(&path, b"not arrow data").unwrap();
        let result = load_record_batch(&path).unwrap();
        assert!(result.is_none());
        assert!(!path.exists(), "corrupt file should be deleted");
    }
}
