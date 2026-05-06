# CSV Parser MVP Architecture

This document captures all architectural decisions made for the CSV Parser implementation for the MVP of FM ValueScout. It serves as the technical blueprint for the parsing pipeline and data transport layer.

## Overview

The CSV Parser is the data ingestion layer for FM ValueScout. It reads Football Manager CSV exports (semicolon-delimited, 82 columns), transforms and validates the data, computes derived metrics, and makes the data available to the frontend for scouting and analysis.

## Core Architectural Decisions

### 1. Data Transport: Arrow IPC (Not JSON)

**Decision:** Use Arrow IPC binary format for all data transport between Rust backend and React frontend. Do not serialize to JSON.

**Rationale:**
- A 5,000-row × 82-column FM CSV becomes ~80-120 MB of JSON text
- JSON parsing in JavaScript blocks the main thread for hundreds of milliseconds
- Arrow IPC binary is 5-10x more compact for numeric-heavy data (~8-15 MB)
- Arrow JS deserializes binary buffers directly into typed arrays without GC overhead
- DuckDB (post-MVP) outputs Arrow natively — no pipeline rewrite needed

**Implementation:**
```rust
// Serialize RecordBatch to Arrow IPC binary
let buffer = serialize_ipc(&batch)?; // Vec<u8>

// Frontend receives ArrayBuffer, Arrow JS deserializes
```

### 2. No Polars for MVP

**Decision:** Skip Polars. Use `csv` crate for parsing and `arrow` crate for data structures directly.

**Rationale:**
- Polars is overkill for MVP scale (~256-5,000 rows)
- Heavy dependency (significant compile time, larger binary)
- Most CSV columns require bespoke parsing logic anyway (currencies, units, special formats)
- Custom parsing in `.map_elements()` negates Polars' vectorized advantage
- The `csv` + `arrow` combination provides everything needed

**Tradeoff:** Slightly more verbose code for building Arrow arrays manually, but cleaner dependency graph and faster builds.

### 3. In-Memory, Single CSV, No Database

**Decision:** Store parsed data in Tauri managed state only. No SQLite or DuckDB for MVP. Single CSV per session.

**Rationale:**
- 5,000 players × 82 columns = ~20-50 MB in a RecordBatch. Fits easily in memory.
- Re-importing CSV on session start is acceptable for MVP scope
- Avoids premature database complexity
- DuckDB migration path remains straightforward (swap data source, same Arrow IPC transport)

**Note:** MVP spec mentions "Local SQLite persistence" but this is a deliberate scope reduction for the initial implementation. Consider caching the parsed Arrow IPC binary to disk for fast session reloads without full re-parsing.

### 4. Parse → Compute → Store Pipeline

**Decision:** Single-pass pipeline: read CSV → parse all raw values → compute row-level metrics → build Arrow arrays → serialize.

**Rationale:**
- No need for intermediate storage (no database, no disk writes)
- Per-90 conversions, ratios, and reverse computations are row-level — all available in a single iteration
- Stored separately would require double memory and redundant serialization
- Raw CSV values remain available alongside computed values (different columns, same table)

**Not:** Parse → Store → Compute → Store (two-pass, redundant)

### 5. Row-Level vs. Dataset-Level Computation

**Decision:**
- **Row-level** (per-90, ratios, reverse computations) — computed in the same loop that parses each row
- **Dataset-level** (percentiles, archetype scores, value scores) — computed after the RecordBatch is built

**Examples:**

*Row-level (same loop):*
```rust
let goals_per_90 = compute_per_90(goals, minutes); // Available per-row
```

*Dataset-level (after RecordBatch):*
```rust
let percentiles = compute_percentiles(&batch); // Needs all values
let scores = apply_archetype(&batch, &percentiles);
```

### 6. ParsedRow Struct Pattern

**Decision:** Use a single struct to hold all parsed values from a CSV row, with methods for computed metrics.

**Rationale:**
- Clear separation: parsing logic in `from_record`, computation logic in methods
- Testable in isolation — construct a `ParsedRow` with known values, assert methods return correct results
- Manages the 82+ fields cleanly (flat data structure, no scattering)
- The loop becomes a sequence of builder appends, not complex conditional logic

```rust
struct ParsedRow {
    pub uid: i64,
    pub name: String,
    pub height: Option<i32>,
    pub minutes: Option<i32>,
    pub goals: Option<i32>,
    // ... all fields
}

impl ParsedRow {
    fn from_record(record: &StringRecord) -> Result<Self, ParseError> { ... }
    fn goals_per_90(&self) -> Option<f64> { ... }
    fn pass_completion_ratio(&self) -> Option<f64> { ... }
}
```

### 7. Unit Stripping After CSV Read

**Decision:** Read all CSV columns as strings first. Strip units (`" cm"`, `"km"`) during the parse-to-type transformation, not during CSV reading.

**Rationale:**
- Polars' CSV reader (or `csv` crate) would choke on `"199 cm"` as an integer
- Units are presentation concerns, not data concerns
- The schema declares the column type (`height: Int32`), no need for units in the data
- Cleaner to handle this as a string-to-type transformation step

**Order:**
1. CSV reader: all columns as `Utf8` (strings)
2. Strip units: `"199 cm"` → `"199"`
3. Cast to type: `"199"` → `199i32`
4. Compute metrics: now all values are numeric

### 8. Precompute All Percentiles and Scores at Import

**Decision:** At import time, compute:
- Percentiles for all metrics against "all positions" pool
- Percentiles for all metrics against each position pool
- All archetype scores (quality and value) for all archetypes
- All value scores (quality × transfer value multiplier)

Store everything in Tauri state. All subsequent frontend queries just filter and return pre-computed data.

**Rationale:**
- Computation is fast (< 1 second for 5,000 rows) and happens during the user's expected loading time
- All queries become near-instant (just filter + serialize, no calculation)
- Simpler query logic — no runtime percentile computation
- Fixed set of archetypes in MVP, so precomputing is feasible
- Memory footprint is trivial (a few MB)

**Tradeoff:** Custom archetypes (post-MVP) must be computed on-demand, but they're just weighted sums over existing percentile columns — still fast.

### 9. Tauri Managed State for In-Memory Persistence

**Decision:** Store the full RecordBatch and all precomputed data in Tauri managed state (`RwLock<Option<PrecomputedData>>`) between commands.

**Rationale:**
- Allows data to persist across multiple frontend requests without re-parsing
- Thread-safe access with `RwLock` (multiple reads, single write)
- Clean separation between import command (writes state) and query commands (read state)
- No external dependencies for state management

```rust
struct AppState {
    players: RwLock<Option<PrecomputedData>>,
}

struct PrecomputedData {
    raw: RecordBatch,
    percentiles_all: RecordBatch,
    percentiles_by_position: HashMap<String, RecordBatch>,
    archetype_scores: RecordBatch,
}
```

### 10. One RecordBatch Per Request

**Decision:** Each Tauri command returns a single, complete RecordBatch containing everything the frontend needs to render. No multiple batches, no joining on the frontend.

**Rationale:**
- Frontend is a thin presentation layer — it receives "show this" and renders it
- Backend handles all filtering, joining, and computation
- Simpler frontend code (no complex data manipulation)
- Better performance (Rust does the heavy lifting)

**Example — Role Search Request:**
- Frontend: `invoke("get_role_scores", { position: "DL", archetype: "ball_playing_cb", comparison_pool: "position" })`
- Backend: Filters to DL, retrieves precomputed percentiles for "position" pool, retrieves precomputed scores for archetype
- Backend: Builds result RecordBatch with uid + name + age + club + quality_score + value_score + top N metric percentiles
- Frontend: Receives single Arrow Table, renders as-is

## Step-by-Step Implementation

### Step 1: Add Dependencies

Add to `src-tauri/Cargo.toml`:

```toml
csv = "1"
arrow = "53"
```

That's it for the Rust side. Two crates. No Polars.

Frontend Arrow JS dependency can wait until Step 8 — don't add until needed.

### Step 2: Define Arrow Schema

Create `src-tauri/src/schema.rs`. Define the complete schema — every column the final RecordBatch will contain, including both raw parsed fields and computed fields.

This is your contract between Rust and React. Both the Rust parsing and the React rendering will reference these names. Get them right once, use them everywhere.

```rust
use arrow::datatypes::{DataType, Field, Schema};

pub fn player_schema() -> Schema {
    Schema::new(vec![
        Field::new("uid", DataType::Int64, false),
        Field::new("name", DataType::Utf8, false),
        Field::new("height", DataType::Int32, true),
        Field::new("minutes", DataType::Int32, true),
        Field::new("goals", DataType::Int32, true),
        Field::new("goals_per_90", DataType::Float64, true),
        Field::new("assists", DataType::Int32, true),
        Field::new("assists_per_90", DataType::Float64, true),
        // ... all 82 raw + computed columns
    ])
}
```

### Step 3: Write Individual Parse Functions

Create `src-tauri/src/parsers.rs`. Write a pure function for each non-trivial column. These are small, testable functions:

```rust
pub fn parse_height(raw: &str) -> Option<i32> {
    raw.trim()
        .strip_suffix(" cm")
        .and_then(|s| s.parse().ok())
}

pub fn parse_transfer_value(raw: &str) -> Option<i64> {
    // Handle "€62M - €94M" → 94_000_000
    // Handle "€155K" → 155_000
    // Handle "€19.25K" → 19_250
}

pub fn parse_wage(raw: &str) -> Option<(i64, Option<String>)> {
    // Handle "€74K p/w" → (74_000, Some("p/w"))
    // Return both value and denomination
}

pub fn parse_appearances(raw: &str) -> Option<(i32, i32)> {
    // Handle "46 (9)" → (46, 9)
    // Handle "39" → (39, 0)
}

pub fn parse_distance(raw: &str) -> Option<f32> {
    // Handle "312.7km" → 312.7
}

pub fn parse_int(raw: &str) -> Option<i32> {
    raw.trim().parse().ok()
}

pub fn parse_float(raw: &str) -> Option<f64> {
    raw.trim().parse().ok()
}
```

**Test each one** against your test CSV data (`docs/notes/test-files/Test_CSV_2026_04_29.csv`):
- `"199 cm"` → `Some(199)`
- `"€62M - €94M"` → `Some(94_000_000)`
- `"46 (9)"` → `Some((46, 9))`
- `"312.7km"` → `Some(312.7)`

Simple integer/string columns (name, uid, age, goals, assists, etc.) don't need custom parsers — generic `parse_int` and `parse_string` cover them.

### Step 4: Build the ParsedRow Struct

Create `src-tauri/src/parsed_row.rs`. This struct holds every raw parsed value from a single CSV row, plus methods for computed metrics:

```rust
use std::error::Error;
use std::fmt;
use csv::StringRecord;

#[derive(Debug)]
pub struct ParseError {
    pub message: String,
}

impl fmt::Display for ParseError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Parse error: {}", self.message)
    }
}

impl Error for ParseError {}

pub struct ParsedRow {
    pub uid: i64,
    pub name: String,
    pub height: Option<i32>,
    pub minutes: Option<i32>,
    pub goals: Option<i32>,
    pub assists: Option<i32>,
    pub shots_outside_per_90: Option<f64>,
    pub passes_attempted: Option<i32>,
    pub passes_completed: Option<i32>,
    // ... all raw parsed fields
}

impl ParsedRow {
    pub fn from_record(record: &StringRecord) -> Result<Self, ParseError> {
        Ok(Self {
            uid: crate::parsers::parse_int(&record["Unique ID"])
                .ok_or_else(|| ParseError {
                    message: "Invalid or missing Unique ID".to_string(),
                })? as i64,
            name: record["Player"].to_string(),
            height: crate::parsers::parse_height(&record["Height"]),
            minutes: crate::parsers::parse_int(&record["Minutes"]),
            goals: crate::parsers::parse_int(&record["Goals"]),
            assists: crate::parsers::parse_int(&record["Assists"]),
            shots_outside_per_90: crate::parsers::parse_float(
                &record["Shots From Outside The Box Per 90 minutes"],
            ),
            passes_attempted: crate::parsers::parse_int(&record["Pas A"]),
            passes_completed: crate::parsers::parse_int(&record["Pas C"]),
            // ... all other fields
        })
    }

    // Computed metrics (row-level)
    pub fn goals_per_90(&self) -> Option<f64> {
        compute_per_90(self.goals, self.minutes)
    }

    pub fn assists_per_90(&self) -> Option<f64> {
        compute_per_90(self.assists, self.minutes)
    }

    pub fn shots_outside_total(&self) -> Option<i32> {
        compute_total(self.shots_outside_per_90, self.minutes)
    }

    pub fn pass_completion_ratio(&self) -> Option<f64> {
        match (self.passes_attempted, self.passes_completed) {
            (Some(attempted), Some(completed)) if attempted > 0 => {
                Some(completed as f64 / attempted as f64)
            }
            _ => None,
        }
    }
}

fn compute_per_90(total: Option<i32>, minutes: Option<i32>) -> Option<f64> {
    match (total, minutes) {
        (Some(t), Some(m)) if m > 0 => Some(t as f64 * 90.0 / m as f64),
        _ => None,
    }
}

fn compute_total(per_90: Option<f64>, minutes: Option<i32>) -> Option<i32> {
    match (per_90, minutes) {
        (Some(p90), Some(m)) if m > 0 => Some((p90 * m as f64 / 90.0) as i32),
        _ => None,
    }
}
```

**Test this too.** Feed it a `StringRecord` built from your test CSV's header + a data row, assert the struct fields are correct and the computed methods return the right values.

### Step 5: Build the CSV → RecordBatch Pipeline

Create `src-tauri/src/ingest.rs`. This ties everything together:

```rust
use arrow::array::{Int32Builder, Int64Builder, Float64Builder, StringBuilder};
use arrow::datatypes::SchemaRef;
use arrow::record_batch::RecordBatch;
use csv::ReaderBuilder;
use std::sync::Arc;

use crate::schema::player_schema;
use crate::parsed_row::ParsedRow;
use crate::parsers::parse_int;

pub fn ingest_csv(path: &str) -> Result<RecordBatch, IngestError> {
    let mut reader = ReaderBuilder::new()
        .separator(b';')
        .from_path(path)
        .map_err(|e| IngestError::Io(e))?;

    // 1. Validate headers
    let headers = reader.headers()?.clone();
    validate_headers(&headers)?;

    // 2. Prepare Arrow builders
    let schema = Arc::new(player_schema());

    let mut uid_builder = Int64Builder::new();
    let mut name_builder = StringBuilder::new();
    let mut height_builder = Int32Builder::new();
    let mut minutes_builder = Int32Builder::new();
    let mut goals_builder = Int32Builder::new();
    let mut goals_per_90_builder = Float64Builder::new();
    let mut assists_builder = Int32Builder::new();
    let mut assists_per_90_builder = Float64Builder::new();
    // ... one builder per schema field

    // 3. Loop through rows
    for result in reader.records() {
        let record = result.map_err(|e| IngestError::Csv(e))?;
        let row = ParsedRow::from_record(&record)
            .map_err(|e| IngestError::Parse(e.message))?;

        // Append to builders in schema order
        uid_builder.append_value(row.uid);
        name_builder.append_value(&row.name);
        height_builder.append_option(row.height);
        minutes_builder.append_option(row.minutes);
        goals_builder.append_option(row.goals);
        goals_per_90_builder.append_option(row.goals_per_90());
        assists_builder.append_option(row.assists);
        assists_per_90_builder.append_option(row.assists_per_90());
        // ... all columns
    }

    // 4. Build RecordBatch
    let batch = RecordBatch::try_new(
        schema,
        vec![
            uid_builder.finish().into(),
            name_builder.finish().into(),
            height_builder.finish().into(),
            minutes_builder.finish().into(),
            goals_builder.finish().into(),
            goals_per_90_builder.finish().into(),
            assists_builder.finish().into(),
            assists_per_90_builder.finish().into(),
            // ... all arrays in schema order
        ],
    )
    .map_err(|e| IngestError::Arrow(e))?;

    Ok(batch)
}

fn validate_headers(headers: &csv::StringRecord) -> Result<(), IngestError> {
    let required = vec!["Unique ID", "Player", "Height", "Minutes", "Goals"];
    for col in &required {
        if !headers.contains(*col) {
            return Err(IngestError::InvalidCsv(
                format!("Missing required column: {}", col),
            ));
        }
    }
    Ok(())
}

#[derive(Debug)]
pub enum IngestError {
    Io(std::io::Error),
    Csv(csv::Error),
    Parse(String),
    InvalidCsv(String),
    Arrow(arrow::error::ArrowError),
}

impl std::fmt::Display for IngestError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            IngestError::Io(e) => write!(f, "IO error: {}", e),
            IngestError::Csv(e) => write!(f, "CSV error: {}", e),
            IngestError::Parse(msg) => write!(f, "Parse error: {}", msg),
            IngestError::InvalidCsv(msg) => write!(f, "Invalid CSV: {}", msg),
            IngestError::Arrow(e) => write!(f, "Arrow error: {}", e),
        }
    }
}

impl std::error::Error for IngestError {}
```

### Step 6: Serialize to Arrow IPC

Create `src-tauri/src/arrow_ipc.rs`:

```rust
use arrow::ipc::writer::StreamWriter;
use arrow::record_batch::RecordBatch;

pub fn serialize_ipc(batch: &RecordBatch) -> Result<Vec<u8>, arrow::error::ArrowError> {
    let mut buffer = Vec::new();
    let mut writer = StreamWriter::try_new(&mut buffer, batch.schema().as_ref())?;
    writer.write(batch)?;
    writer.finish()?;
    Ok(buffer)
}
```

### Step 7: Define State and Commands

Create `src-tauri/src/state.rs`:

```rust
use arrow::record_batch::RecordBatch;
use std::collections::HashMap;
use std::sync::{Arc, RwLock};

#[derive(Clone)]
pub struct PrecomputedData {
    pub raw: RecordBatch,
    pub percentiles_all: RecordBatch,
    pub percentiles_by_position: HashMap<String, RecordBatch>,
    pub archetype_scores: RecordBatch,
}

pub struct AppState {
    pub players: RwLock<Option<Arc<PrecomputedData>>>,
}

impl AppState {
    pub fn new() -> Self {
        Self {
            players: RwLock::new(None),
        }
    }
}
```

Then wire it up in `src-tauri/src/main.rs`:

```rust
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::Arc;
use tauri::State;

mod arrow_ipc;
mod ingest;
mod parsed_row;
mod parsers;
mod schema;
mod state;

use arrow_ipc::serialize_ipc;
use ingest::ingest_csv;
use state::{AppState, PrecomputedData};

#[tauri::command]
fn import_csv(state: State<AppState>, path: String) -> Result<Vec<u8>, String> {
    // 1. Parse CSV
    let raw = ingest_csv(&path).map_err(|e| e.to_string())?;

    // 2. Precompute everything
    let percentiles_all = compute_percentiles(&raw, &raw);
    let percentiles_by_position = compute_percentiles_by_position(&raw);
    let archetype_scores = compute_all_archetype_scores(&raw, &percentiles_all, &percentiles_by_position);

    // 3. Store in state
    let data = PrecomputedData {
        raw: raw.clone(),
        percentiles_all,
        percentiles_by_position,
        archetype_scores,
    };
    *state.players.write().unwrap() = Some(Arc::new(data));

    // 4. Return raw data for the database view
    serialize_ipc(&raw).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_role_scores(
    state: State<AppState>,
    position: String,
    archetype: String,
    comparison_pool: String,
) -> Result<Vec<u8>, String> {
    let guard = state.players.read().unwrap();
    let data = guard.as_ref().ok_or("No data imported")?;

    // 1. Filter to position
    let filtered = filter_by_position(&data.raw, &position);

    // 2. Get precomputed percentiles for chosen pool
    let percentiles = match comparison_pool.as_str() {
        "all" => &data.percentiles_all,
        "position" => data.percentiles_by_position.get(&position).unwrap_or(&data.percentiles_all),
        _ => &data.percentiles_all,
    };

    // 3. Get precomputed scores for archetype
    let scores = filter_archetype_scores(&data.archetype_scores, &position, &archetype);

    // 4. Build result batch: uid + name + age + club + quality_score + value_score + metric percentiles
    let result = build_result_batch(&filtered, percentiles, &scores);

    serialize_ipc(&result).map_err(|e| e.to_string())
}

fn compute_percentiles(batch: &RecordBatch, pool: &RecordBatch) -> RecordBatch {
    // TODO: Implement percentile computation
    // For each metric column:
    //   - Extract column values from pool
    //   - Sort and compute percentile ranks
    //   - Apply ranks to batch values
    batch.clone()
}

fn compute_percentiles_by_position(batch: &RecordBatch) -> HashMap<String, RecordBatch> {
    // TODO: Extract unique positions, compute percentiles per position
    HashMap::new()
}

fn compute_all_archetype_scores(
    raw: &RecordBatch,
    percentiles_all: &RecordBatch,
    percentiles_by_position: &HashMap<String, RecordBatch>,
) -> RecordBatch {
    // TODO: Apply archetype weights to percentiles, compute quality and value scores
    raw.clone()
}

fn filter_by_position(batch: &RecordBatch, position: &str) -> RecordBatch {
    // TODO: Filter batch to rows where position column contains the specified position
    batch.clone()
}

fn filter_archetype_scores(scores: &RecordBatch, position: &str, archetype: &str) -> RecordBatch {
    // TODO: Extract scores for specific position/archetype combination
    scores.clone()
}

fn build_result_batch(
    filtered: &RecordBatch,
    percentiles: &RecordBatch,
    scores: &RecordBatch,
) -> RecordBatch {
    // TODO: Join filtered + percentiles + scores into result batch
    filtered.clone()
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_process::init())
        .manage(AppState::new())
        .invoke_handler(tauri::generate_handler![import_csv, get_role_scores])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

### Step 8: Frontend Arrow Deserialization

This is where you add the Arrow JS dependency and write the deserialization on the React side. The frontend receives raw bytes and reconstructs the table.

Add to `package.json`:

```json
{
  "dependencies": {
    "apache-arrow": "^17.0.0"
  }
}
```

Then in your React code:

```tsx
import { Table } from 'apache-arrow';

// Import CSV
const importCSV = async (path: string) => {
  const buffer = await invoke<Uint8Array>('import_csv', { path });
  const table = Table.from([buffer]);
  // Store table in state, render in components
};

// Get role scores
const getRoleScores = async (position: string, archetype: string, comparisonPool: string) => {
  const buffer = await invoke<Uint8Array>('get_role_scores', {
    position,
    archetype,
    comparisonPool,
  });
  const table = Table.from([buffer]);
  // Render results
};
```

## Post-MVP Considerations

### Disk Caching

To avoid re-parsing CSV on every session start, cache the parsed Arrow IPC binary to disk after import:

```rust
use std::fs;

fn cache_ipc(data: &[u8], cache_path: &str) -> std::io::Result<()> {
    fs::write(cache_path, data)
}

fn load_cached_ipc(cache_path: &str) -> std::io::Result<Vec<u8>> {
    fs::read(cache_path)
}
```

On session start, check for cached file. If present, load directly. If not, require import. This gives you persistence without a database.

### DuckDB Migration

When DuckDB arrives, the architecture remains the same. Only the data source changes:

```rust
// Old: Read from CSV
let raw = ingest_csv(&path)?;

// New: Query DuckDB
let conn = Connection::open(&db_path)?;
let mut stmt = conn.prepare("SELECT * FROM players")?;
let raw = stmt.query_arrow(None)?.next().unwrap()?;
```

Everything downstream — Arrow IPC, Tauri commands, frontend deserialization — stays identical. DuckDB outputs Arrow natively, so the RecordBatch → IPC serialization is unchanged.

### Custom Archetypes

Users creating custom archetypes post-MVP can't be precomputed at import time. However:

1. Percentiles are already precomputed (per metric, per pool)
2. Custom archetype is just a different set of weights applied to existing percentiles
3. Computation is a simple weighted sum — still fast (< 100ms)

The custom archetype flow becomes:

```rust
#[tauri::command]
fn get_custom_archetype_scores(
    state: State<AppState>,
    weights: HashMap<String, f64>, // metric_name -> weight
    comparison_pool: String,
) -> Result<Vec<u8>, String> {
    let guard = state.players.read().unwrap();
    let data = guard.as_ref().ok_or("No data imported")?;

    let percentiles = match comparison_pool.as_str() {
        "all" => &data.percentiles_all,
        "position" => &data.percentiles_by_position.get(&position)?,
        _ => &data.percentiles_all,
    };

    let scores = compute_custom_archetype_scores(&percentiles, &weights);
    serialize_ipc(&scores).map_err(|e| e.to_string())
}
```

## Summary

This architecture provides:

- **Fast, efficient parsing** with minimal dependencies
- **Compact binary transport** via Arrow IPC (5-10x smaller than JSON)
- **Near-instant queries** via precomputation at import time
- **Clean separation** between data (backend) and presentation (frontend)
- **Straightforward migration path** to DuckDB for post-MVP features
- **Testable components** at every level (parsers, ParsedRow, pipelines)

The critical path is Steps 1-7. Step 3 (parsers) and Step 4 (ParsedRow) contain the bulk of the domain logic. Steps 5-7 are plumbing. Write tests as you go, especially for the parsers using your test CSV.
