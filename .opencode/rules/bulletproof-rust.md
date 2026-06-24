---
name: bulletproof-rust
description: Rules for building production-ready Rust backends in a Tauri context.
alwaysApply: false
---

# Bulletproof Rust

## Project Structure & Naming

### RULE 1: Use this directory layout

```
src-tauri/src
├── commands/       feature-mapped Tauri command handlers
│   ├── files/
│   │   ├── mod.rs
│   │   ├── types.rs
│   │   └── handlers.rs
│   └── ai/
│       ├── mod.rs
│       ├── types.rs
│       └── handlers.rs
├── models/         shared domain structs and enums
├── services/       business logic, I/O, external HTTP
├── state/          global app state (mod.rs)
├── error.rs        single AppError enum
└── lib.rs          module declarations + Tauri builder
```

### RULE 2: Architecture flows one way — models → services → commands ← state

- `models/` — pure data, no logic, `#[derive(Serialize, Deserialize)]`
- `services/` — all business logic and I/O
- `commands/` — thin: validate input, call service, return result
- `state/` — injected into commands via `State<'_, AppState>`

Commands must not contain business logic. Services must not know about Tauri.

### RULE 3: Naming conventions (RFC 430)

```
Modules/files:       snake_case.rs
Structs/enums:       PascalCase
Functions/variables: snake_case
Constants:           SCREAMING_SNAKE_CASE
Tauri commands:      feature_action (files_list_directory, ai_send_request)
```

### RULE 4: Every Tauri command follows this signature

```rust
#[tauri::command]
pub async fn feature_action_name(
    input: InputType,
    state: State<'_, AppState>,
) -> Result<OutputType, AppError> {
    // Validate
    // Call service
    // Return
}
```

Every command must be registered in `lib.rs`:

```rust
.invoke_handler(tauri::generate_handler![
    commands::files::files_list_directory,
    commands::files::files_read_file,
    commands::ai::ai_send_request,
])
```

---

## Error Handling

### RULE 5: Single AppError enum — use thiserror + Serialize

```rust
use serde::Serialize;
use thiserror::Error;

#[derive(Error, Debug, Serialize)]
pub enum AppError {
    #[error("IO error: {0}")]
    Io(String),
    #[error("AI provider error: {0}")]
    AiProvider(String),
    #[error("Invalid request: {0}")]
    BadRequest(String),
    #[error("Not found: {0}")]
    NotFound(String),
    #[error("Unauthorized: {0}")]
    Unauthorized(String),
}

impl From<std::io::Error> for AppError {
    fn from(err: std::io::Error) -> Self {
        AppError::Io(err.to_string())
    }
}
```

Every external error type needs an `impl From<ForeignError> for AppError`.

### RULE 6: Every function returns Result — use ? everywhere

```rust
pub async fn read_config() -> Result<Config, AppError> {
    let content = tokio::fs::read_to_string("config.json").await?;
    let config: Config = serde_json::from_str(&content)
        .map_err(|e| AppError::BadRequest(e.to_string()))?;
    Ok(config)
}
```

Never call `unwrap()` or `expect()` outside of `#[cfg(test)]` or examples.

---

## I/O & State

### RULE 7: Use tokio::fs in async functions — never std::fs

```rust
// CORRECT
let content = tokio::fs::read_to_string(path).await?;

// WRONG — blocks the async runtime
let content = std::fs::read_to_string(path)?;
```

### RULE 8: Single reqwest::Client in AppState — reuse across all commands

```rust
// src-tauri/src/state/mod.rs
use reqwest::Client;
use std::sync::Mutex;

pub struct AppState {
    pub http_client: Client,
    pub config: Mutex<AppConfig>,
}

impl AppState {
    pub fn new() -> Self {
        Self {
            http_client: Client::new(),
            config: Mutex::new(AppConfig::default()),
        }
    }
}
```

Register in `lib.rs`:

```rust
.manage(state::AppState::new())
```

### RULE 9: Mutable shared state uses Mutex or RwLock

```rust
#[tauri::command]
pub async fn update_config(
    new_config: AppConfig,
    state: State<'_, AppState>,
) -> Result<(), AppError> {
    let mut cfg = state.config.lock().map_err(|e| AppError::Io(e.to_string()))?;
    *cfg = new_config;
    Ok(())
}
```

### RULE 10: All IPC types derive Serialize and Deserialize

```rust
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileEntry {
    pub path: String,
    pub name: String,
    pub size: u64,
    pub modified_at: u64,
    pub is_directory: bool,
}
```

### RULE 11: Stream large responses via emit — never buffer entirely

```rust
#[tauri::command]
pub async fn ai_stream_request(
    request: AiRequest,
    app: AppHandle,
) -> Result<(), AppError> {
    let mut stream = make_streaming_request(&request).await?;
    while let Some(chunk) = stream.next().await {
        app.emit("ai:stream", chunk)?;
    }
    app.emit("ai:stream", AiStreamChunk { delta: String::new(), done: true })?;
    Ok(())
}
```

---

## Security

### RULE 12: Secrets go in the OS keychain — never hardcoded or sent to frontend

```rust
use keyring::Entry;

pub fn store_api_key(provider: &str, key: &str) -> Result<(), AppError> {
    let entry = Entry::new("app-name", provider)
        .map_err(|e| AppError::Io(e.to_string()))?;
    entry.set_password(key)
        .map_err(|e| AppError::Io(e.to_string()))?;
    Ok(())
}

pub fn get_api_key(provider: &str) -> Result<String, AppError> {
    let entry = Entry::new("app-name", provider)
        .map_err(|e| AppError::Io(e.to_string()))?;
    entry.get_password()
        .map_err(|e| AppError::Io(e.to_string()))
}
```

### RULE 13: Validate all IPC input — never trust frontend data

```rust
#[tauri::command]
pub async fn files_read_file(path: String) -> Result<String, AppError> {
    let path = std::path::PathBuf::from(path);

    // Prevent directory traversal
    if path.components().any(|c| matches!(c, std::path::Component::ParentDir)) {
        return Err(AppError::BadRequest("Invalid path".to_string()));
    }

    tokio::fs::read_to_string(&path).await.map_err(Into::into)
}
```

### RULE 14: CSP in tauri.conf.json — strict defaults

```json
{
  "security": {
    "csp": "default-src 'self'",
    "dangerousDisableAssetCspModification": false
  }
}
```

---

## Testing & CI

### RULE 15: Unit tests live in #[cfg(test)] mod tests

```rust
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_validate_path_accepts_normal_paths() {
        assert!(validate_path("/home/user/file.txt").is_ok());
    }

    #[test]
    fn test_validate_path_rejects_traversal() {
        assert!(validate_path("../../../etc/passwd").is_err());
    }
}
```

Run: `cargo test`

### RULE 16: Integration tests use tauri::test::mock_builder

```rust
#[test]
fn test_list_directory_returns_entries() {
    let app = tauri::test::mock_builder()
        .invoke_handler(tauri::generate_handler![files_list_directory])
        .build();

    let result: serde_json::Value = app
        .invoke("files_list_directory", serde_json::json!({ "path": "/tmp" }))
        .unwrap();

    assert!(result.is_object());
}
```

### RULE 17: Pre-commit runs cargo fmt, clippy, and test

The `.husky/pre-commit` hook must run:

```sh
cargo fmt --check
cargo clippy -- -D warnings
cargo test
```

### RULE 18: rustfmt.toml at workspace root

```toml
# rustfmt.toml
edition = "2021"
max_width = 100
tab_spaces = 4
```
