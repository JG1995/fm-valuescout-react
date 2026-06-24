use arrow::array::{Array, Float64Array, Int32Array, Int64Array, StringArray};
use csv::{ReaderBuilder, WriterBuilder};
use fm_valuescout::data::ingest::{ingest_csv, IngestError};
use fm_valuescout::data::schema::player_schema;

const CSV_PATH: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../docs/notes/test-files/Test_CSV_2026_04_29.csv"
);

const V3_CSV_PATH: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../docs/notes/test-files/Sønderjyske/2026_06_01_v3.csv"
);

const REDESIGN_CSV_PATH: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../docs/notes/test-files/june_header_redesign.csv"
);

fn col_idx(batch: &arrow::record_batch::RecordBatch, name: &str) -> usize {
    batch.schema().index_of(name).unwrap()
}

fn create_temp_csv_without_cols(exclude: &[&str], suffix: &str) -> String {
    let path = format!("/tmp/fm_ingest_test_{suffix}.csv");

    let mut rdr = ReaderBuilder::new()
        .delimiter(b';')
        .from_path(CSV_PATH)
        .unwrap();

    let raw = rdr.headers().unwrap().clone();
    let cleaned: Vec<&str> = raw
        .iter()
        .enumerate()
        .map(|(i, f)| {
            if i == 0 {
                f.trim_start_matches('\u{feff}')
            } else {
                f
            }
        })
        .collect();

    let keep: Vec<usize> = cleaned
        .iter()
        .enumerate()
        .filter(|(_, name)| !exclude.contains(name))
        .map(|(i, _)| i)
        .collect();

    let mut wtr = WriterBuilder::new()
        .delimiter(b';')
        .from_path(&path)
        .unwrap();

    wtr.write_record(keep.iter().map(|&i| cleaned[i])).unwrap();

    for result in rdr.records() {
        let rec = result.unwrap();
        wtr.write_record(keep.iter().map(|&i| rec.get(i).unwrap_or("")))
            .unwrap();
    }

    wtr.flush().unwrap();
    path
}

// ---------------------------------------------------------------

#[test]
fn test_ingest_happy_path() {
    let batch = ingest_csv(CSV_PATH, 0).unwrap();

    assert_eq!(*batch.schema(), player_schema());
    assert_eq!(batch.num_rows(), 256);

    // First row: Anatolii Trubin (GK)
    let uid_idx = col_idx(&batch, "uid");
    let name_idx = col_idx(&batch, "name");
    let height_idx = col_idx(&batch, "height");
    let goals_idx = col_idx(&batch, "goals");
    let wage_idx = col_idx(&batch, "wage");
    let transfer_idx = col_idx(&batch, "transfer_value");
    let appearance_start_idx = col_idx(&batch, "appearances_start");
    let clean_sheets_idx = col_idx(&batch, "clean_sheets");
    let passes_attempted_idx = col_idx(&batch, "passes_attempted");
    let passes_completed_idx = col_idx(&batch, "passes_completed");

    let uid_arr = batch
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    let name_arr = batch
        .column(name_idx)
        .as_any()
        .downcast_ref::<StringArray>()
        .unwrap();
    let height_arr = batch
        .column(height_idx)
        .as_any()
        .downcast_ref::<Int32Array>()
        .unwrap();
    let goals_arr = batch
        .column(goals_idx)
        .as_any()
        .downcast_ref::<Int32Array>()
        .unwrap();
    let wage_arr = batch
        .column(wage_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    let transfer_arr = batch
        .column(transfer_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    let app_start_arr = batch
        .column(appearance_start_idx)
        .as_any()
        .downcast_ref::<Int32Array>()
        .unwrap();
    let clean_sheets_arr = batch
        .column(clean_sheets_idx)
        .as_any()
        .downcast_ref::<Int32Array>()
        .unwrap();
    let passes_attempted_arr = batch
        .column(passes_attempted_idx)
        .as_any()
        .downcast_ref::<Int32Array>()
        .unwrap();
    let passes_completed_arr = batch
        .column(passes_completed_idx)
        .as_any()
        .downcast_ref::<Int32Array>()
        .unwrap();

    assert_eq!(uid_arr.value(0), 71101334);
    assert_eq!(name_arr.value(0), "Anatolii Trubin");
    assert_eq!(height_arr.value(0), 199);
    assert_eq!(goals_arr.value(0), 0);
    assert_eq!(wage_arr.value(0), 74_000);
    assert_eq!(transfer_arr.value(0), 94_000_000);
    assert_eq!(app_start_arr.value(0), 46);
    assert_eq!(clean_sheets_arr.value(0), 21);
    assert_eq!(passes_attempted_arr.value(0), 1194);
    assert_eq!(passes_completed_arr.value(0), 1033);

    // Find Haaland by UID and verify computed fields
    let haaland_uid: i64 = 29179241;
    let haaland_row = (0..batch.num_rows())
        .find(|&i| uid_arr.value(i) == haaland_uid)
        .unwrap();

    let goals_per_90_idx = col_idx(&batch, "goals_per_90");
    let pass_comp_ratio_idx = col_idx(&batch, "pass_completion_ratio");
    let minutes_idx = col_idx(&batch, "minutes");

    let goals_per_90_arr = batch
        .column(goals_per_90_idx)
        .as_any()
        .downcast_ref::<Float64Array>()
        .unwrap();
    let pass_comp_ratio_arr = batch
        .column(pass_comp_ratio_idx)
        .as_any()
        .downcast_ref::<Float64Array>()
        .unwrap();
    let minutes_arr = batch
        .column(minutes_idx)
        .as_any()
        .downcast_ref::<Int32Array>()
        .unwrap();

    assert_eq!(minutes_arr.value(haaland_row), 3490);
    let exp_g90 = 32.0 * 90.0 / 3490.0;
    assert!((goals_per_90_arr.value(haaland_row) - exp_g90).abs() < 0.0001);
    let exp_ratio = 1048.0 / 1173.0;
    assert!((pass_comp_ratio_arr.value(haaland_row) - exp_ratio).abs() < 0.0001);
}

#[test]
fn test_ingest_missing_optional_columns() {
    let path = create_temp_csv_without_cols(&["CA", "PA"], "no_ca_pa");
    let batch = ingest_csv(&path, 0).unwrap();

    assert_eq!(batch.num_rows(), 256);

    let ca_idx = col_idx(&batch, "current_ability");
    let pa_idx = col_idx(&batch, "potential_ability");

    let ca_arr = batch
        .column(ca_idx)
        .as_any()
        .downcast_ref::<Int32Array>()
        .unwrap();
    let pa_arr = batch
        .column(pa_idx)
        .as_any()
        .downcast_ref::<Int32Array>()
        .unwrap();

    for i in 0..batch.num_rows() {
        assert!(ca_arr.is_null(i));
        assert!(pa_arr.is_null(i));
    }

    // Non-optional columns still populated correctly
    let uid_idx = col_idx(&batch, "uid");
    let uid_arr = batch
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    assert_eq!(uid_arr.value(0), 71101334);

    std::fs::remove_file(&path).ok();
}

#[test]
fn test_ingest_missing_required_column() {
    let path = create_temp_csv_without_cols(&["Unique ID"], "no_uid");
    let result = ingest_csv(&path, 0);

    match result {
        Err(IngestError::InvalidCsv(msg)) => {
            assert!(msg.contains("Unique ID"), "got: {msg}");
        }
        other => panic!("expected IngestError::InvalidCsv, got: {other:?}"),
    }

    std::fs::remove_file(&path).ok();
}

#[test]
fn test_ingest_file_not_found() {
    let result = ingest_csv("/nonexistent/path/file.csv", 0);
    assert!(matches!(result, Err(IngestError::Csv(_))));
}

#[test]
fn test_ingest_column_count_matches_schema() {
    let batch = ingest_csv(CSV_PATH, 0).unwrap();
    assert_eq!(batch.num_columns(), player_schema().fields().len());
}

#[test]
fn test_ingest_column_types_match_schema() {
    let batch = ingest_csv(CSV_PATH, 0).unwrap();
    let schema = player_schema();
    for (i, field) in schema.fields().iter().enumerate() {
        assert_eq!(
            batch.column(i).data_type(),
            field.data_type(),
            "column {i} '{}' type mismatch",
            field.name()
        );
    }
}

#[test]
fn test_ingest_v3_asking_price_and_save_ratio() {
    let batch = ingest_csv(V3_CSV_PATH, 1).unwrap();
    assert!(batch.num_rows() > 0, "v3 CSV should have rows");

    let uid_idx = col_idx(&batch, "uid");
    let asking_idx = col_idx(&batch, "asking_price");
    let transfer_idx = col_idx(&batch, "transfer_value");
    let save_ratio_idx = col_idx(&batch, "save_ratio");

    let uid_arr = batch
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    let asking_arr = batch
        .column(asking_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    let transfer_arr = batch
        .column(transfer_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    let save_ratio_arr = batch
        .column(save_ratio_idx)
        .as_any()
        .downcast_ref::<Float64Array>()
        .unwrap();

    // Philipp Schulze (uid 2000072153) has Asking Price €195K, Transfer Value €190K-€600K
    // transfer_value should be overridden to 195000 (asking price)
    let schulze_row = (0..batch.num_rows())
        .find(|&i| uid_arr.value(i) == 2000072153)
        .unwrap();
    assert!(
        !asking_arr.is_null(schulze_row),
        "Asking Price should be present"
    );
    assert_eq!(asking_arr.value(schulze_row), 195_000);
    assert_eq!(
        transfer_arr.value(schulze_row),
        195_000,
        "transfer_value should equal asking_price when present"
    );

    // Philipp Schulze is a GK with Sv % = 72, so save_ratio should be 0.72
    assert!(
        !save_ratio_arr.is_null(schulze_row),
        "save_ratio should be present for GK"
    );
    assert!(
        (save_ratio_arr.value(schulze_row) - 0.72).abs() < 0.001,
        "save_ratio from CSV Sv % should be ~0.72, got {}",
        save_ratio_arr.value(schulze_row)
    );

    // Jakob Golz (uid 91175821) is a GK with Sv % = 75
    let golz_row = (0..batch.num_rows())
        .find(|&i| uid_arr.value(i) == 91175821)
        .unwrap();
    assert!(
        (save_ratio_arr.value(golz_row) - 0.75).abs() < 0.001,
        "save_ratio from CSV Sv % should be ~0.75, got {}",
        save_ratio_arr.value(golz_row)
    );

    // Non-GK rows should have null asking_price and null save_ratio from CSV
    // (since non-GKs have Sv % = 0 in the CSV, we fall back to computed)
    let meier_row = (0..batch.num_rows())
        .find(|&i| uid_arr.value(i) == 91177001)
        .unwrap();
    assert!(
        !asking_arr.is_null(meier_row),
        "Non-GK should still have Asking Price if present in CSV"
    );
    assert_eq!(asking_arr.value(meier_row), 115_000);
}

#[test]
fn test_ingest_redesign_format() {
    let batch = ingest_csv(REDESIGN_CSV_PATH, 0).unwrap();
    assert_eq!(
        batch.num_rows(),
        357,
        "redesign CSV should have 357 data rows"
    );

    // Verify renamed column values for Nader Jindaoui (UID 91175638)
    let uid_idx = col_idx(&batch, "uid");
    let shots_on_target_idx = col_idx(&batch, "shots_on_target");
    let passes_completed_idx = col_idx(&batch, "passes_completed");
    let yellow_cards_idx = col_idx(&batch, "yellow_cards");
    let player_of_the_match_idx = col_idx(&batch, "player_of_the_match");
    let headers_won_idx = col_idx(&batch, "headers_won");

    let uid_arr = batch
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    let shots_on_target_arr = batch
        .column(shots_on_target_idx)
        .as_any()
        .downcast_ref::<Int32Array>()
        .unwrap();
    let passes_completed_arr = batch
        .column(passes_completed_idx)
        .as_any()
        .downcast_ref::<Int32Array>()
        .unwrap();
    let yellow_cards_arr = batch
        .column(yellow_cards_idx)
        .as_any()
        .downcast_ref::<Int32Array>()
        .unwrap();
    let player_of_the_match_arr = batch
        .column(player_of_the_match_idx)
        .as_any()
        .downcast_ref::<Int32Array>()
        .unwrap();
    let headers_won_arr = batch
        .column(headers_won_idx)
        .as_any()
        .downcast_ref::<Int32Array>()
        .unwrap();

    let jindaoui_row = (0..batch.num_rows())
        .find(|&i| uid_arr.value(i) == 91175638)
        .expect("UID 91175638 (Nader Jindaoui) should be in redesign CSV");

    assert_eq!(
        shots_on_target_arr.value(jindaoui_row),
        31,
        "Shots on Target"
    );
    assert_eq!(
        passes_completed_arr.value(jindaoui_row),
        1156,
        "Passes Completed"
    );
    assert_eq!(yellow_cards_arr.value(jindaoui_row), 5, "Yellow Cards");
    assert_eq!(
        player_of_the_match_arr.value(jindaoui_row),
        2,
        "Player of the Match"
    );
    assert_eq!(headers_won_arr.value(jindaoui_row), 18, "Headers Won");
}
