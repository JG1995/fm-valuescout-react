use csv::StringRecord;
use std::error::Error;
use std::fmt;

use crate::data::derived::{from_per_90, per_90_f64, per_90_i32, ratio};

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
    // base info
    pub uid: i64,
    pub name: String,
    pub nation: String,
    pub second_nation: String,
    pub club: String,
    pub division: String,
    pub positions: String,
    pub positions_list: Vec<String>,
    pub age: Option<i32>,
    pub height: Option<i32>,
    pub left_foot: String,
    pub right_foot: String,
    pub current_ability: Option<i32>,
    pub potential_ability: Option<i32>,
    pub transfer_value: Option<i64>,
    pub asking_price: Option<i64>,
    pub wage: Option<i64>,
    pub contract_expiry: Option<String>,
    pub appearances_start: Option<i32>,
    pub appearances_sub: Option<i32>,
    pub minutes: Option<i32>,
    pub source: i8,
    // attacking & finishing
    pub goals: Option<i32>,
    pub goals_per_90: Option<f64>,
    pub goals_from_outside_the_box: Option<i32>,
    pub goals_from_outside_the_box_per_90: Option<f64>,
    pub xg: Option<f64>,
    pub xg_per_90: Option<f64>,
    pub np_xg: Option<f64>,
    pub np_xg_per_90: Option<f64>,
    pub xg_op: Option<f64>,
    pub xg_op_per_90: Option<f64>,
    pub xg_per_shot: Option<f64>,
    pub shots: Option<i32>,
    pub shots_per_90: Option<f64>,
    pub shots_from_outside_the_box: Option<i32>,
    pub shots_from_outside_the_box_per_90: Option<f64>,
    pub shots_on_target: Option<i32>,
    pub shots_on_target_per_90: Option<f64>,
    pub penalties_taken: Option<i32>,
    pub penalties_taken_per_90: Option<f64>,
    pub penalties_scored: Option<i32>,
    pub penalties_scored_per_90: Option<f64>,
    pub penalties_scored_ratio: Option<f64>,
    pub free_kicks: Option<i32>,
    pub free_kicks_per_90: Option<f64>,
    pub minutes_per_goal: Option<f64>,
    pub minutes_per_goal_or_assist: Option<f64>,
    // creativity & chance creation
    pub assists: Option<i32>,
    pub assists_per_90: Option<f64>,
    pub xa: Option<f64>,
    pub xa_per_90: Option<f64>,
    pub chances_created: Option<i32>,
    pub chances_created_per_90: Option<f64>,
    pub clear_cut_chances_created: Option<i32>,
    pub clear_cut_chances_created_per_90: Option<f64>,
    pub key_passes: Option<i32>,
    pub key_passes_per_90: Option<f64>,
    pub open_play_key_passes: Option<i32>,
    pub open_play_key_passes_per_90: Option<f64>,
    pub crosses_attempted: Option<i32>,
    pub crosses_attempted_per_90: Option<f64>,
    pub crosses_completed: Option<i32>,
    pub crosses_completed_per_90: Option<f64>,
    pub cross_completion_ratio: Option<f64>,
    pub open_play_crosses_attempted: Option<i32>,
    pub open_play_crosses_attempted_per_90: Option<f64>,
    pub open_play_crosses_completed: Option<i32>,
    pub open_play_crosses_completed_per_90: Option<f64>,
    pub open_play_cross_completion_ratio: Option<f64>,
    pub minutes_per_assist: Option<f64>,
    // transition & ball progression
    pub passes_attempted: Option<i32>,
    pub passes_attempted_per_90: Option<f64>,
    pub passes_completed: Option<i32>,
    pub passes_completed_per_90: Option<f64>,
    pub pass_completion_ratio: Option<f64>,
    pub progressive_passes: Option<i32>,
    pub progressive_passes_per_90: Option<f64>,
    pub dribbles_made: Option<i32>,
    pub dribbles_made_per_90: Option<f64>,
    pub distance_covered: Option<f64>,
    pub distance_covered_per_90: Option<f64>,
    pub high_intensity_sprints: Option<i32>,
    pub high_intensity_sprints_per_90: Option<f64>,
    pub possession_lost: Option<i32>,
    pub possession_lost_per_90: Option<f64>,
    // defensive actions
    pub tackles_attempted: Option<i32>,
    pub tackles_attempted_per_90: Option<f64>,
    pub tackles_completed: Option<i32>,
    pub tackles_completed_per_90: Option<f64>,
    pub tackle_completion_ratio: Option<f64>,
    pub key_tackles: Option<i32>,
    pub key_tackles_per_90: Option<f64>,
    pub interceptions: Option<i32>,
    pub interceptions_per_90: Option<f64>,
    pub possession_won: Option<i32>,
    pub possession_won_per_90: Option<f64>,
    pub pressures_attempted: Option<i32>,
    pub pressures_attempted_per_90: Option<f64>,
    pub pressures_completed: Option<i32>,
    pub pressures_completed_per_90: Option<f64>,
    pub pressure_success_ratio: Option<f64>,
    pub blocks: Option<i32>,
    pub blocks_per_90: Option<f64>,
    pub shots_blocked_defending: Option<i32>,
    pub shots_blocked_defending_per_90: Option<f64>,
    pub clearances: Option<i32>,
    pub clearances_per_90: Option<f64>,
    // aerial presence
    pub headers_attempted: Option<i32>,
    pub headers_attempted_per_90: Option<f64>,
    pub headers_won: Option<i32>,
    pub headers_won_per_90: Option<f64>,
    pub headers_lost: Option<i32>,
    pub headers_lost_per_90: Option<f64>,
    pub headers_won_ratio: Option<f64>,
    pub key_headers: Option<i32>,
    pub key_headers_per_90: Option<f64>,
    // goalkeeper & shot stopping
    pub clean_sheets: Option<i32>,
    pub clean_sheets_per_90: Option<f64>,
    pub clean_sheets_ratio: Option<f64>,
    pub goals_conceded: Option<i32>,
    pub goals_conceded_per_90: Option<f64>,
    pub saves: Option<i32>,
    pub saves_per_90: Option<f64>,
    pub save_ratio: Option<f64>,
    pub expected_save_percentage: Option<f64>,
    pub xgp: Option<f64>,
    pub xgp_per_90: Option<f64>,
    pub saves_held: Option<i32>,
    pub saves_held_per_90: Option<f64>,
    pub saves_parried: Option<i32>,
    pub saves_parried_per_90: Option<f64>,
    pub saves_tipped: Option<i32>,
    pub saves_tipped_per_90: Option<f64>,
    pub penalties_faced: Option<i32>,
    pub penalties_faced_per_90: Option<f64>,
    pub penalties_saved: Option<i32>,
    pub penalties_saved_per_90: Option<f64>,
    pub penalties_saved_ratio: Option<f64>,
    // discipline & error margins
    pub fouls_made: Option<i32>,
    pub fouls_made_per_90: Option<f64>,
    pub fouls_against: Option<i32>,
    pub fouls_against_per_90: Option<f64>,
    pub yellow_cards: Option<i32>,
    pub yellow_cards_per_90: Option<f64>,
    pub red_cards: Option<i32>,
    pub red_cards_per_90: Option<f64>,
    pub offsides: Option<i32>,
    pub offsides_per_90: Option<f64>,
    pub mistakes_leading_to_goal: Option<i32>,
    pub mistakes_leading_to_goal_per_90: Option<f64>,
    // match impact
    pub average_rating: Option<f64>,
    pub player_of_the_match: Option<i32>,
    pub player_of_the_match_per_90: Option<f64>,
    pub games_won: Option<i32>,
    pub games_drawn: Option<i32>,
    pub games_lost: Option<i32>,
    pub game_win_ratio: Option<f64>,
    pub team_goals: Option<i32>,
    pub team_goals_per_90: Option<f64>,
}

impl ParsedRow {
    pub fn from_record(
        record: &StringRecord,
        headers: &StringRecord,
        source: i8,
    ) -> Result<Self, ParseError> {
        use crate::data::parsers;

        let val = |names: &[&str]| -> &str {
            names
                .iter()
                .filter_map(|name| {
                    headers
                        .iter()
                        .position(|h| h == *name)
                        .and_then(|i| record.get(i))
                })
                .find(|v| !v.is_empty())
                .unwrap_or("")
        };

        let uid = parsers::parse_int(val(&["Unique ID"])).ok_or_else(|| ParseError {
            message: "Invalid or missing Unique ID".to_string(),
        })? as i64;

        let name = val(&["Player"]).to_string();
        let nation = val(&["Nation"]).to_string();
        let second_nation = val(&["2nd Nat"]).to_string();
        let club = val(&["Club"]).to_string();
        let division = val(&["Division"]).to_string();
        let positions_raw = val(&["Position"]).to_string();
        let positions_list = parsers::parse_positions(&positions_raw);
        let age = parsers::parse_int(val(&["Age"]));
        let height = parsers::parse_height(val(&["Height"]));
        let left_foot = val(&["Left Foot"]).to_string();
        let right_foot = val(&["Right Foot"]).to_string();
        let current_ability = parsers::parse_int(val(&["CA"]));
        let potential_ability = parsers::parse_int(val(&["PA"]));
        let raw_transfer_value = parsers::parse_transfer_value(val(&["Transfer Value"]));
        let asking_price = parsers::parse_asking_price(val(&["Asking Price"]));
        let transfer_value = asking_price.or(raw_transfer_value);
        let wage = parsers::parse_wage(val(&["Wage"])).map(|(amt, _)| amt);
        let expiry = val(&["Expires"]).to_string();
        let contract_expiry = if expiry.is_empty() {
            None
        } else {
            Some(expiry)
        };
        let appearances_start = parsers::parse_appearances_start(val(&["Appearances"]));
        let appearances_sub = parsers::parse_appearances_sub(val(&["Appearances"]));
        let minutes = parsers::parse_int(val(&["Minutes"]));
        let goals = parsers::parse_int(val(&["Goals"]));
        let goals_from_outside_the_box = parsers::parse_int(val(&["Goals From Outside The Box"]));
        let xg = parsers::parse_float(val(&["xG"]));
        let np_xg = parsers::parse_float(val(&["NP-xG"]));
        let xg_op = parsers::parse_float(val(&["xG-OP"]));
        let xg_per_shot = parsers::parse_float(val(&["xG/shot"]));
        let shots = parsers::parse_int(val(&["Shots"]));
        let shots_from_outside_the_box_per_90 =
            parsers::parse_float(val(&["Shots From Outside The Box Per 90 minutes"]));
        let shots_on_target = parsers::parse_int(val(&["ShT", "Shots on Target"]));
        let penalties_taken = parsers::parse_int(val(&["Pens", "Penalties Taken"]));
        let penalties_scored = parsers::parse_int(val(&["Pens S", "Penalties Scored"]));
        let free_kicks = parsers::parse_int(val(&["Free Kick Shots"]));
        let assists = parsers::parse_int(val(&["Assists"]));
        let xa = parsers::parse_float(val(&["xA"]));
        let chances_created_per_90 =
            parsers::parse_float(val(&["Ch C/90", "Chances Created per 90"]));
        let clear_cut_chances_created =
            parsers::parse_int(val(&["CCC", "Clear Cut Chances Created"]));
        let key_passes = parsers::parse_int(val(&["Key", "Key Passes"]));
        let open_play_key_passes_per_90 =
            parsers::parse_float(val(&["OP-KP/90", "Open Play Key Passes per 90"]));
        let crosses_attempted = parsers::parse_int(val(&["Cr A", "Crosses Attempted"]));
        let crosses_completed = parsers::parse_int(val(&["Cr C", "Crosses Completed"]));
        let open_play_crosses_attempted =
            parsers::parse_int(val(&["OP-Crs A", "Open Play Crosses Attempted"]));
        let open_play_crosses_completed =
            parsers::parse_int(val(&["OP-Crs C", "Open Play Crosses Completed"]));
        let passes_attempted = parsers::parse_int(val(&["Pas A", "Passes Attempted"]));
        let passes_completed = parsers::parse_int(val(&["Ps C", "Passes Completed", "Pas C"]));
        let progressive_passes = parsers::parse_int(val(&["PsP"]));
        let dribbles_made = parsers::parse_int(val(&["Drb", "Dribbles"]));
        let distance_covered = parsers::parse_distance(val(&["Distance"])).map(|v| v as f64);
        let high_intensity_sprints_per_90 = parsers::parse_float(val(&["Sprints/90"]));
        let possession_lost_per_90 = parsers::parse_float(val(&[
            "Poss Lost/90",
            "Possession Lost per 90",
            "Possession Lost per 90",
        ]));
        let tackles_attempted = parsers::parse_int(val(&["Tck A", "Tackles Attempted"]));
        let tackles_completed =
            parsers::parse_int(val(&["Tck C", "Tackled Completed", "Tackles Completed"]));
        let key_tackles = parsers::parse_int(val(&["K Tck", "Key Tackles"]));
        let interceptions = parsers::parse_int(val(&["Itc", "Interceptions"]));
        let possession_won_per_90 = parsers::parse_float(val(&[
            "Poss Won/90",
            "Possession Won per 90",
            "Possession Won per 90",
        ]));
        let pressures_attempted = parsers::parse_int(val(&["Pres A"]));
        let pressures_completed = parsers::parse_int(val(&["Pres C"]));
        let blocks = parsers::parse_int(val(&["Blk"]));
        let shots_blocked_defending = parsers::parse_int(val(&["Shts Blckd"]));
        let clearances = parsers::parse_int(val(&["Clearances"]));
        let headers_attempted = parsers::parse_int(val(&["Hdrs A", "Headers Attempted"]));
        let headers_won = parsers::parse_int(val(&["Hdrs", "Headers Won"]));
        let headers_lost_per_90 = parsers::parse_float(val(&["Hdrs L/90", "Headers Lost per 90"]));
        let key_headers_per_90 = parsers::parse_float(val(&["K Hdrs/90", "Key Headers per 90"]));
        let clean_sheets = parsers::parse_int(val(&["Clean Sheets"]));
        let goals_conceded = parsers::parse_int(val(&["Goals Conceded"]));
        let saves_per_90 = parsers::parse_float(val(&["Saves/90", "Saves per 90"]));
        let expected_save_percentage =
            parsers::parse_float(val(&["xSv %", "Expected Save Percentage"]));
        let xgp = parsers::parse_float(val(&["xGP"]));
        let saves_held = parsers::parse_int(val(&["Svh", "Saves Held"]));
        let saves_parried = parsers::parse_int(val(&["Svp", "Saves Parried"]));
        let saves_tipped = parsers::parse_int(val(&["Svt", "Saves Tipped"]));
        let penalties_faced = parsers::parse_int(val(&["Pens Faced", "Penalties Faced"]));
        let penalties_saved = parsers::parse_int(val(&["Pens Saved", "Penalties Saved"]));
        let fouls_made = parsers::parse_int(val(&["Fouls Made"]));
        let fouls_against = parsers::parse_int(val(&["Fouls Against"]));
        let yellow_cards = parsers::parse_int(val(&["Yel", "Yellow Cards"]));
        let red_cards = parsers::parse_int(val(&["Red cards"]));
        let offsides = parsers::parse_int(val(&["Off"]));
        let mistakes_leading_to_goal =
            parsers::parse_int(val(&["MLG", "Mistakes Leading to Goals"]));
        let average_rating = parsers::parse_float(val(&["Rating"]));
        let player_of_the_match = parsers::parse_int(val(&["PoM", "Player of the Match"]));
        let games_won = parsers::parse_int(val(&["Games Won"]));
        let games_drawn = parsers::parse_int(val(&["Games Drawn"]));
        let games_lost = parsers::parse_int(val(&["Games Lost"]));
        let team_goals = parsers::parse_int(val(&["Team Goals"]));

        let goals_per_90 = per_90_i32(goals, minutes);
        let goals_from_outside_the_box_per_90 = per_90_i32(goals_from_outside_the_box, minutes);
        let xg_per_90 = per_90_f64(xg, minutes);
        let np_xg_per_90 = per_90_f64(np_xg, minutes);
        let xg_op_per_90 = per_90_f64(xg_op, minutes);
        let shots_per_90 = per_90_i32(shots, minutes);
        let shots_from_outside_the_box = from_per_90(shots_from_outside_the_box_per_90, minutes);
        let shots_on_target_per_90 = per_90_i32(shots_on_target, minutes);
        let penalties_taken_per_90 = per_90_i32(penalties_taken, minutes);
        let penalties_scored_per_90 = per_90_i32(penalties_scored, minutes);
        let penalties_scored_ratio = ratio(penalties_scored, penalties_taken);
        let free_kicks_per_90 = per_90_i32(free_kicks, minutes);
        let minutes_per_goal = match (minutes, goals) {
            (Some(m), Some(g)) if g > 0 => Some(m as f64 / g as f64),
            _ => None,
        };
        let minutes_per_goal_or_assist = match (minutes, goals, assists) {
            (Some(m), Some(g), Some(a)) if g + a > 0 => Some(m as f64 / (g + a) as f64),
            _ => None,
        };
        let assists_per_90 = per_90_i32(assists, minutes);
        let xa_per_90 = per_90_f64(xa, minutes);
        let chances_created = from_per_90(chances_created_per_90, minutes);
        let clear_cut_chances_created_per_90 = per_90_i32(clear_cut_chances_created, minutes);
        let key_passes_per_90 = per_90_i32(key_passes, minutes);
        let open_play_key_passes = from_per_90(open_play_key_passes_per_90, minutes);
        let crosses_attempted_per_90 = per_90_i32(crosses_attempted, minutes);
        let crosses_completed_per_90 = per_90_i32(crosses_completed, minutes);
        let cross_completion_ratio = ratio(crosses_completed, crosses_attempted);
        let open_play_crosses_attempted_per_90 = per_90_i32(open_play_crosses_attempted, minutes);
        let open_play_crosses_completed_per_90 = per_90_i32(open_play_crosses_completed, minutes);
        let open_play_cross_completion_ratio =
            ratio(open_play_crosses_completed, open_play_crosses_attempted);
        let minutes_per_assist = match (minutes, assists) {
            (Some(m), Some(a)) if a > 0 => Some(m as f64 / a as f64),
            _ => None,
        };
        let passes_attempted_per_90 = per_90_i32(passes_attempted, minutes);
        let passes_completed_per_90 = per_90_i32(passes_completed, minutes);
        let pass_completion_ratio = ratio(passes_completed, passes_attempted);
        let progressive_passes_per_90 = per_90_i32(progressive_passes, minutes);
        let dribbles_made_per_90 = per_90_i32(dribbles_made, minutes);
        let distance_covered_per_90 = per_90_f64(distance_covered, minutes);
        let high_intensity_sprints = from_per_90(high_intensity_sprints_per_90, minutes);
        let possession_lost = from_per_90(possession_lost_per_90, minutes);
        let tackles_attempted_per_90 = per_90_i32(tackles_attempted, minutes);
        let tackles_completed_per_90 = per_90_i32(tackles_completed, minutes);
        let tackle_completion_ratio = ratio(tackles_completed, tackles_attempted);
        let key_tackles_per_90 = per_90_i32(key_tackles, minutes);
        let interceptions_per_90 = per_90_i32(interceptions, minutes);
        let possession_won = from_per_90(possession_won_per_90, minutes);
        let pressures_attempted_per_90 = per_90_i32(pressures_attempted, minutes);
        let pressures_completed_per_90 = per_90_i32(pressures_completed, minutes);
        let pressure_success_ratio = ratio(pressures_completed, pressures_attempted);
        let blocks_per_90 = per_90_i32(blocks, minutes);
        let shots_blocked_defending_per_90 = per_90_i32(shots_blocked_defending, minutes);
        let clearances_per_90 = per_90_i32(clearances, minutes);
        let headers_attempted_per_90 = per_90_i32(headers_attempted, minutes);
        let headers_won_per_90 = per_90_i32(headers_won, minutes);
        let headers_lost = from_per_90(headers_lost_per_90, minutes);
        let headers_won_ratio = ratio(headers_won, headers_attempted);
        let key_headers = from_per_90(key_headers_per_90, minutes);
        let clean_sheets_per_90 = per_90_i32(clean_sheets, minutes);
        let clean_sheets_ratio = match (clean_sheets, appearances_start, appearances_sub) {
            (Some(cs), Some(s), Some(sub)) if s + sub > 0 => Some(cs as f64 / (s + sub) as f64),
            _ => None,
        };
        let goals_conceded_per_90 = per_90_i32(goals_conceded, minutes);
        let saves = from_per_90(saves_per_90, minutes);
        let csv_save_pct = parsers::parse_float(val(&["Sv %", "Save Percentage"]));
        let save_ratio = match csv_save_pct {
            Some(pct) if pct > 0.0 => Some(pct / 100.0),
            _ => match (saves, goals_conceded) {
                (Some(sv), Some(gc)) if sv + gc > 0 => Some(sv as f64 / (sv + gc) as f64),
                _ => None,
            },
        };
        let xgp_per_90 = per_90_f64(xgp, minutes);
        let saves_held_per_90 = per_90_i32(saves_held, minutes);
        let saves_parried_per_90 = per_90_i32(saves_parried, minutes);
        let saves_tipped_per_90 = per_90_i32(saves_tipped, minutes);
        let penalties_faced_per_90 = per_90_i32(penalties_faced, minutes);
        let penalties_saved_per_90 = per_90_i32(penalties_saved, minutes);
        let penalties_saved_ratio = ratio(penalties_saved, penalties_faced);
        let fouls_made_per_90 = per_90_i32(fouls_made, minutes);
        let fouls_against_per_90 = per_90_i32(fouls_against, minutes);
        let yellow_cards_per_90 = per_90_i32(yellow_cards, minutes);
        let red_cards_per_90 = per_90_i32(red_cards, minutes);
        let offsides_per_90 = per_90_i32(offsides, minutes);
        let mistakes_leading_to_goal_per_90 = per_90_i32(mistakes_leading_to_goal, minutes);
        let player_of_the_match_per_90 = per_90_i32(player_of_the_match, minutes);
        let game_win_ratio = match (games_won, games_drawn, games_lost) {
            (Some(w), Some(d), Some(l)) if w + d + l > 0 => Some(w as f64 / (w + d + l) as f64),
            _ => None,
        };
        let team_goals_per_90 = per_90_i32(team_goals, minutes);

        Ok(Self {
            uid,
            name,
            nation,
            second_nation,
            club,
            division,
            positions: positions_raw,
            positions_list,
            age,
            height,
            left_foot,
            right_foot,
            current_ability,
            potential_ability,
            transfer_value,
            asking_price,
            wage,
            contract_expiry,
            appearances_start,
            appearances_sub,
            minutes,
            source,
            goals,
            goals_per_90,
            goals_from_outside_the_box,
            goals_from_outside_the_box_per_90,
            xg,
            xg_per_90,
            np_xg,
            np_xg_per_90,
            xg_op,
            xg_op_per_90,
            xg_per_shot,
            shots,
            shots_per_90,
            shots_from_outside_the_box,
            shots_from_outside_the_box_per_90,
            shots_on_target,
            shots_on_target_per_90,
            penalties_taken,
            penalties_taken_per_90,
            penalties_scored,
            penalties_scored_per_90,
            penalties_scored_ratio,
            free_kicks,
            free_kicks_per_90,
            minutes_per_goal,
            minutes_per_goal_or_assist,
            assists,
            assists_per_90,
            xa,
            xa_per_90,
            chances_created,
            chances_created_per_90,
            clear_cut_chances_created,
            clear_cut_chances_created_per_90,
            key_passes,
            key_passes_per_90,
            open_play_key_passes,
            open_play_key_passes_per_90,
            crosses_attempted,
            crosses_attempted_per_90,
            crosses_completed,
            crosses_completed_per_90,
            cross_completion_ratio,
            open_play_crosses_attempted,
            open_play_crosses_attempted_per_90,
            open_play_crosses_completed,
            open_play_crosses_completed_per_90,
            open_play_cross_completion_ratio,
            minutes_per_assist,
            passes_attempted,
            passes_attempted_per_90,
            passes_completed,
            passes_completed_per_90,
            pass_completion_ratio,
            progressive_passes,
            progressive_passes_per_90,
            dribbles_made,
            dribbles_made_per_90,
            distance_covered,
            distance_covered_per_90,
            high_intensity_sprints,
            high_intensity_sprints_per_90,
            possession_lost,
            possession_lost_per_90,
            tackles_attempted,
            tackles_attempted_per_90,
            tackles_completed,
            tackles_completed_per_90,
            tackle_completion_ratio,
            key_tackles,
            key_tackles_per_90,
            interceptions,
            interceptions_per_90,
            possession_won,
            possession_won_per_90,
            pressures_attempted,
            pressures_attempted_per_90,
            pressures_completed,
            pressures_completed_per_90,
            pressure_success_ratio,
            blocks,
            blocks_per_90,
            shots_blocked_defending,
            shots_blocked_defending_per_90,
            clearances,
            clearances_per_90,
            headers_attempted,
            headers_attempted_per_90,
            headers_won,
            headers_won_per_90,
            headers_lost,
            headers_lost_per_90,
            headers_won_ratio,
            key_headers,
            key_headers_per_90,
            clean_sheets,
            clean_sheets_per_90,
            clean_sheets_ratio,
            goals_conceded,
            goals_conceded_per_90,
            saves,
            saves_per_90,
            save_ratio,
            expected_save_percentage,
            xgp,
            xgp_per_90,
            saves_held,
            saves_held_per_90,
            saves_parried,
            saves_parried_per_90,
            saves_tipped,
            saves_tipped_per_90,
            penalties_faced,
            penalties_faced_per_90,
            penalties_saved,
            penalties_saved_per_90,
            penalties_saved_ratio,
            fouls_made,
            fouls_made_per_90,
            fouls_against,
            fouls_against_per_90,
            yellow_cards,
            yellow_cards_per_90,
            red_cards,
            red_cards_per_90,
            offsides,
            offsides_per_90,
            mistakes_leading_to_goal,
            mistakes_leading_to_goal_per_90,
            average_rating,
            player_of_the_match,
            player_of_the_match_per_90,
            games_won,
            games_drawn,
            games_lost,
            game_win_ratio,
            team_goals,
            team_goals_per_90,
        })
    }
}
