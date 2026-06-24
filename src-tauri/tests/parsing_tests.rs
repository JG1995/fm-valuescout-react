use csv::{ReaderBuilder, StringRecord};
use fm_valuescout::data::row::ParsedRow;

const CSV_PATH: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../docs/notes/test-files/Test_CSV_2026_04_29.csv"
);

const REDESIGN_CSV_PATH: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../docs/notes/test-files/june_header_redesign.csv"
);

fn load_headers(rdr: &mut csv::Reader<std::fs::File>) -> StringRecord {
    let raw = rdr.headers().unwrap().clone();
    let cleaned: Vec<&str> = raw
        .iter()
        .enumerate()
        .map(|(i, field)| {
            if i == 0 {
                field.trim_start_matches('\u{feff}')
            } else {
                field
            }
        })
        .collect();
    StringRecord::from(cleaned.as_slice())
}

fn parse_row(uid: &str) -> ParsedRow {
    let mut rdr = ReaderBuilder::new()
        .delimiter(b';')
        .from_path(CSV_PATH)
        .unwrap();
    let headers = load_headers(&mut rdr);
    for result in rdr.records() {
        let record = result.unwrap();
        if record.get(0).unwrap() == uid {
            return ParsedRow::from_record(&record, &headers, 0).unwrap();
        }
    }
    panic!("row with UID {uid} not found in CSV");
}

#[test]
fn test_gk_row_anatolii_trubin() {
    let row = parse_row("71101334");
    assert_eq!(row.name, "Anatolii Trubin");
    assert_eq!(row.positions, "GK");
    assert_eq!(row.positions_list, vec!["GK"]);
    assert_eq!(row.nation, "UKR");
    assert_eq!(row.height, Some(199));
    assert_eq!(row.transfer_value, Some(94_000_000));
    assert_eq!(row.wage, Some(74_000));
    assert_eq!(row.appearances_start, Some(46));
    assert_eq!(row.appearances_sub, Some(9));
    assert_eq!(row.minutes, Some(4470));
    assert_eq!(row.goals, Some(0));
    assert_eq!(row.assists, Some(0));
    assert_eq!(row.clean_sheets, Some(21));
    assert_eq!(row.goals_conceded, Some(39));
    assert!((row.expected_save_percentage.unwrap() - 87.0).abs() < 0.01);
    assert!((row.distance_covered.unwrap() - 312.7).abs() < 0.01);
    assert!((row.average_rating.unwrap() - 6.93).abs() < 0.01);
    assert_eq!(row.fouls_made, Some(1));
    assert_eq!(row.fouls_against, Some(22));
    assert_eq!(row.passes_attempted, Some(1194));
    assert_eq!(row.passes_completed, Some(1033));
    assert_eq!(row.player_of_the_match, Some(6));
    assert_eq!(row.penalties_faced, Some(6));
    assert_eq!(row.penalties_saved, Some(4));
    assert_eq!(row.appearances_sub, Some(9));
}

#[test]
fn test_striker_row_erling_haaland() {
    let row = parse_row("29179241");
    assert_eq!(row.name, "Erling Haaland");
    assert_eq!(row.positions_list, vec!["ST"]);
    assert_eq!(row.nation, "NOR");
    assert_eq!(row.transfer_value, Some(229_000_000));
    assert_eq!(row.wage, Some(525_000));
    assert_eq!(row.goals, Some(32));
    assert_eq!(row.assists, Some(7));
    assert_eq!(row.shots, Some(173));
    assert_eq!(row.shots_on_target, Some(97));
    assert_eq!(row.penalties_taken, Some(1));
    assert_eq!(row.penalties_scored, Some(1));
    assert_eq!(row.minutes, Some(3490));

    let exp_goals_per_90 = 32.0 * 90.0 / 3490.0;
    assert!((row.goals_per_90.unwrap() - exp_goals_per_90).abs() < 0.0001);

    let exp_pass_ratio = 1048.0 / 1173.0;
    assert!((row.pass_completion_ratio.unwrap() - exp_pass_ratio).abs() < 0.0001);

    let exp_min_per_goal = 3490.0 / 32.0;
    assert!((row.minutes_per_goal.unwrap() - exp_min_per_goal).abs() < 0.01);
}

#[test]
fn test_not_for_sale_transfer_value() {
    let row = parse_row("2000115202");
    assert_eq!(row.name, "Désiré Doué");
    assert_eq!(row.positions_list, vec!["AM_C", "AM_L", "AM_R"]);
    assert_eq!(row.transfer_value, Some(9_007_199_254_740_991));
    assert_eq!(row.wage, Some(125_000));
}

#[test]
fn test_single_transfer_value() {
    let row = parse_row("2000245263");
    assert_eq!(row.name, "Johan Manzambi");
    assert_eq!(row.positions_list, vec!["AM_C", "DM", "M_C"]);
    assert_eq!(row.transfer_value, Some(68_000_000));
    assert_eq!(row.wage, Some(23_000));
}

#[test]
fn test_million_wage() {
    let row = parse_row("28108494");
    assert_eq!(row.name, "Phil Foden");
    assert_eq!(row.positions_list, vec!["AM_C", "AM_L", "AM_R", "M_C"]);
    assert_eq!(row.wage, Some(1_200_000));
    assert_eq!(row.age, Some(26));
}

#[test]
fn test_k_to_m_range_transfer_value() {
    let row = parse_row("48037822");
    assert_eq!(row.name, "Ibrahima Konaté");
    assert_eq!(row.positions_list, vec!["D_C"]);
    assert_eq!(row.transfer_value, Some(7_000_000));
}

#[test]
fn test_zero_distance_returned_as_some_zero() {
    let row = parse_row("2000188173");
    assert_eq!(row.name, "Assan Ouédraogo");
    assert_eq!(row.positions_list, vec!["AM_C", "AM_L", "M_C"]);
    assert_eq!(row.distance_covered, Some(0.0));
    assert_eq!(row.goals, Some(6));
    assert_eq!(row.assists, Some(9));
}

#[test]
fn test_contract_expiry_not_empty() {
    let row = parse_row("71101334");
    assert_eq!(row.contract_expiry.as_deref(), Some("30/6/2028"));
}

#[test]
fn test_save_ratio_computed_correctly() {
    let row = parse_row("98040383");
    assert_eq!(row.name, "Gregor Kobel");
    assert_eq!(row.positions_list, vec!["GK"]);
    assert_eq!(row.clean_sheets, Some(23));
    assert_eq!(row.goals_conceded, Some(29));
    assert_eq!(row.saves_per_90, Some(2.0));

    assert_eq!(
        row.saves,
        Some(((2.0_f64 * 3960.0_f64) / 90.0_f64).round() as i32)
    );

    let exp_save_ratio = 88.0 / (88.0 + 29.0);
    assert!((row.save_ratio.unwrap() - exp_save_ratio).abs() < 0.001);
}

#[test]
fn test_goalkeeper_clean_sheets_ratio() {
    let row = parse_row("98040383");
    let exp = 23.0 / (9.0 + 28.0);
    assert!((row.clean_sheets_ratio.unwrap() - exp).abs() < 0.001);
}

#[test]
fn test_distance_covered_is_f64() {
    let row = parse_row("29179241");
    assert!((row.distance_covered.unwrap() - 425.5).abs() < 0.1);
}

#[test]
fn test_redesign_row_nader_jindaoui() {
    let mut rdr = ReaderBuilder::new()
        .delimiter(b';')
        .from_path(REDESIGN_CSV_PATH)
        .unwrap();
    let headers = load_headers(&mut rdr);
    let mut row: Option<ParsedRow> = None;
    for result in rdr.records() {
        let record = result.unwrap();
        if record.get(0).unwrap() == "91175638" {
            row = Some(ParsedRow::from_record(&record, &headers, 0).unwrap());
            break;
        }
    }
    let row = row.expect("row with UID 91175638 not found in redesign CSV");

    // Renamed columns — should fail with current val("ShT"), val("Ps C"), etc.
    assert_eq!(row.shots_on_target, Some(31), "Shots on Target");
    assert_eq!(row.passes_completed, Some(1156), "Passes Completed");
    assert_eq!(row.yellow_cards, Some(5), "Yellow Cards");
    assert_eq!(row.player_of_the_match, Some(2), "Player of the Match");
    assert_eq!(row.headers_won, Some(18), "Headers Won");
}
