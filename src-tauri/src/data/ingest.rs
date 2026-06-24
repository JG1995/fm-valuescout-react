use arrow::array::{
    Float64Builder, Int32Builder, Int64Builder, Int8Builder, ListBuilder, StringBuilder,
};
use arrow::record_batch::RecordBatch;
use csv::ReaderBuilder;
use std::sync::Arc;

use crate::data::row::ParsedRow;
use crate::data::schema::player_schema;

pub fn ingest_csv(path: &str, source: i8) -> Result<RecordBatch, IngestError> {
    let mut reader = ReaderBuilder::new()
        .delimiter(b';')
        .from_path(path)
        .map_err(|e| IngestError::Csv(e))?;

    let raw = reader.headers().map_err(|e| IngestError::Csv(e))?.clone();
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
    let headers = csv::StringRecord::from(cleaned.as_slice());
    validate_headers(&headers)?;

    let schema = Arc::new(player_schema());

    let mut uid_builder = Int64Builder::new();
    let mut name_builder = StringBuilder::new();
    let mut nation_builder = StringBuilder::new();
    let mut second_nation_builder = StringBuilder::new();
    let mut club_builder = StringBuilder::new();
    let mut division_builder = StringBuilder::new();
    let mut positions_builder = StringBuilder::new();
    let mut positions_list_builder = ListBuilder::new(StringBuilder::new());
    let mut age_builder = Int32Builder::new();
    let mut height_builder = Int32Builder::new();
    let mut left_foot_builder = StringBuilder::new();
    let mut right_foot_builder = StringBuilder::new();
    let mut current_ability_builder = Int32Builder::new();
    let mut potential_ability_builder = Int32Builder::new();
    let mut transfer_value_builder = Int64Builder::new();
    let mut asking_price_builder = Int64Builder::new();
    let mut wage_builder = Int64Builder::new();
    let mut contract_expiry_builder = StringBuilder::new();
    let mut appearances_start_builder = Int32Builder::new();
    let mut appearances_sub_builder = Int32Builder::new();
    let mut minutes_builder = Int32Builder::new();
    let mut source_builder = Int8Builder::new();
    let mut goals_builder = Int32Builder::new();
    let mut goals_per_90_builder = Float64Builder::new();
    let mut goals_from_outside_the_box_builder = Int32Builder::new();
    let mut goals_from_outside_the_box_per_90_builder = Float64Builder::new();
    let mut xg_builder = Float64Builder::new();
    let mut xg_per_90_builder = Float64Builder::new();
    let mut np_xg_builder = Float64Builder::new();
    let mut np_xg_per_90_builder = Float64Builder::new();
    let mut xg_op_builder = Float64Builder::new();
    let mut xg_op_per_90_builder = Float64Builder::new();
    let mut xg_per_shot_builder = Float64Builder::new();
    let mut shots_builder = Int32Builder::new();
    let mut shots_per_90_builder = Float64Builder::new();
    let mut shots_from_outside_the_box_builder = Int32Builder::new();
    let mut shots_from_outside_the_box_per_90_builder = Float64Builder::new();
    let mut shots_on_target_builder = Int32Builder::new();
    let mut shots_on_target_per_90_builder = Float64Builder::new();
    let mut penalties_taken_builder = Int32Builder::new();
    let mut penalties_taken_per_90_builder = Float64Builder::new();
    let mut penalties_scored_builder = Int32Builder::new();
    let mut penalties_scored_per_90_builder = Float64Builder::new();
    let mut penalties_scored_ratio_builder = Float64Builder::new();
    let mut free_kicks_builder = Int32Builder::new();
    let mut free_kicks_per_90_builder = Float64Builder::new();
    let mut minutes_per_goal_builder = Float64Builder::new();
    let mut minutes_per_goal_or_assist_builder = Float64Builder::new();
    let mut assists_builder = Int32Builder::new();
    let mut assists_per_90_builder = Float64Builder::new();
    let mut xa_builder = Float64Builder::new();
    let mut xa_per_90_builder = Float64Builder::new();
    let mut chances_created_builder = Int32Builder::new();
    let mut chances_created_per_90_builder = Float64Builder::new();
    let mut clear_cut_chances_created_builder = Int32Builder::new();
    let mut clear_cut_chances_created_per_90_builder = Float64Builder::new();
    let mut key_passes_builder = Int32Builder::new();
    let mut key_passes_per_90_builder = Float64Builder::new();
    let mut open_play_key_passes_builder = Int32Builder::new();
    let mut open_play_key_passes_per_90_builder = Float64Builder::new();
    let mut crosses_attempted_builder = Int32Builder::new();
    let mut crosses_attempted_per_90_builder = Float64Builder::new();
    let mut crosses_completed_builder = Int32Builder::new();
    let mut crosses_completed_per_90_builder = Float64Builder::new();
    let mut cross_completion_ratio_builder = Float64Builder::new();
    let mut open_play_crosses_attempted_builder = Int32Builder::new();
    let mut open_play_crosses_attempted_per_90_builder = Float64Builder::new();
    let mut open_play_crosses_completed_builder = Int32Builder::new();
    let mut open_play_crosses_completed_per_90_builder = Float64Builder::new();
    let mut open_play_cross_completion_ratio_builder = Float64Builder::new();
    let mut minutes_per_assist_builder = Float64Builder::new();
    let mut passes_attempted_builder = Int32Builder::new();
    let mut passes_attempted_per_90_builder = Float64Builder::new();
    let mut passes_completed_builder = Int32Builder::new();
    let mut passes_completed_per_90_builder = Float64Builder::new();
    let mut pass_completion_ratio_builder = Float64Builder::new();
    let mut progressive_passes_builder = Int32Builder::new();
    let mut progressive_passes_per_90_builder = Float64Builder::new();
    let mut dribbles_made_builder = Int32Builder::new();
    let mut dribbles_made_per_90_builder = Float64Builder::new();
    let mut distance_covered_builder = Float64Builder::new();
    let mut distance_covered_per_90_builder = Float64Builder::new();
    let mut high_intensity_sprints_builder = Int32Builder::new();
    let mut high_intensity_sprints_per_90_builder = Float64Builder::new();
    let mut possession_lost_builder = Int32Builder::new();
    let mut possession_lost_per_90_builder = Float64Builder::new();
    let mut tackles_attempted_builder = Int32Builder::new();
    let mut tackles_attempted_per_90_builder = Float64Builder::new();
    let mut tackles_completed_builder = Int32Builder::new();
    let mut tackles_completed_per_90_builder = Float64Builder::new();
    let mut tackle_completion_ratio_builder = Float64Builder::new();
    let mut key_tackles_builder = Int32Builder::new();
    let mut key_tackles_per_90_builder = Float64Builder::new();
    let mut interceptions_builder = Int32Builder::new();
    let mut interceptions_per_90_builder = Float64Builder::new();
    let mut possession_won_builder = Int32Builder::new();
    let mut possession_won_per_90_builder = Float64Builder::new();
    let mut pressures_attempted_builder = Int32Builder::new();
    let mut pressures_attempted_per_90_builder = Float64Builder::new();
    let mut pressures_completed_builder = Int32Builder::new();
    let mut pressures_completed_per_90_builder = Float64Builder::new();
    let mut pressure_success_ratio_builder = Float64Builder::new();
    let mut blocks_builder = Int32Builder::new();
    let mut blocks_per_90_builder = Float64Builder::new();
    let mut shots_blocked_defending_builder = Int32Builder::new();
    let mut shots_blocked_defending_per_90_builder = Float64Builder::new();
    let mut clearances_builder = Int32Builder::new();
    let mut clearances_per_90_builder = Float64Builder::new();
    let mut headers_attempted_builder = Int32Builder::new();
    let mut headers_attempted_per_90_builder = Float64Builder::new();
    let mut headers_won_builder = Int32Builder::new();
    let mut headers_won_per_90_builder = Float64Builder::new();
    let mut headers_lost_builder = Int32Builder::new();
    let mut headers_lost_per_90_builder = Float64Builder::new();
    let mut headers_won_ratio_builder = Float64Builder::new();
    let mut key_headers_builder = Int32Builder::new();
    let mut key_headers_per_90_builder = Float64Builder::new();
    let mut clean_sheets_builder = Int32Builder::new();
    let mut clean_sheets_per_90_builder = Float64Builder::new();
    let mut clean_sheets_ratio_builder = Float64Builder::new();
    let mut goals_conceded_builder = Int32Builder::new();
    let mut goals_conceded_per_90_builder = Float64Builder::new();
    let mut saves_builder = Int32Builder::new();
    let mut saves_per_90_builder = Float64Builder::new();
    let mut save_ratio_builder = Float64Builder::new();
    let mut expected_save_percentage_builder = Float64Builder::new();
    let mut xgp_builder = Float64Builder::new();
    let mut xgp_per_90_builder = Float64Builder::new();
    let mut saves_held_builder = Int32Builder::new();
    let mut saves_held_per_90_builder = Float64Builder::new();
    let mut saves_parried_builder = Int32Builder::new();
    let mut saves_parried_per_90_builder = Float64Builder::new();
    let mut saves_tipped_builder = Int32Builder::new();
    let mut saves_tipped_per_90_builder = Float64Builder::new();
    let mut penalties_faced_builder = Int32Builder::new();
    let mut penalties_faced_per_90_builder = Float64Builder::new();
    let mut penalties_saved_builder = Int32Builder::new();
    let mut penalties_saved_per_90_builder = Float64Builder::new();
    let mut penalties_saved_ratio_builder = Float64Builder::new();
    let mut fouls_made_builder = Int32Builder::new();
    let mut fouls_made_per_90_builder = Float64Builder::new();
    let mut fouls_against_builder = Int32Builder::new();
    let mut fouls_against_per_90_builder = Float64Builder::new();
    let mut yellow_cards_builder = Int32Builder::new();
    let mut yellow_cards_per_90_builder = Float64Builder::new();
    let mut red_cards_builder = Int32Builder::new();
    let mut red_cards_per_90_builder = Float64Builder::new();
    let mut offsides_builder = Int32Builder::new();
    let mut offsides_per_90_builder = Float64Builder::new();
    let mut mistakes_leading_to_goal_builder = Int32Builder::new();
    let mut mistakes_leading_to_goal_per_90_builder = Float64Builder::new();
    let mut average_rating_builder = Float64Builder::new();
    let mut player_of_the_match_builder = Int32Builder::new();
    let mut player_of_the_match_per_90_builder = Float64Builder::new();
    let mut games_won_builder = Int32Builder::new();
    let mut games_drawn_builder = Int32Builder::new();
    let mut games_lost_builder = Int32Builder::new();
    let mut game_win_ratio_builder = Float64Builder::new();
    let mut team_goals_builder = Int32Builder::new();
    let mut team_goals_per_90_builder = Float64Builder::new();

    for result in reader.records() {
        let record = result.map_err(|e| IngestError::Csv(e))?;
        let row = ParsedRow::from_record(&record, &headers, source)
            .map_err(|e| IngestError::Parse(e.message))?;

        uid_builder.append_value(row.uid);
        name_builder.append_value(&row.name);
        nation_builder.append_value(&row.nation);
        second_nation_builder.append_value(&row.second_nation);
        club_builder.append_value(&row.club);
        division_builder.append_value(&row.division);
        positions_builder.append_value(&row.positions);
        for pos in &row.positions_list {
            positions_list_builder.values().append_value(pos);
        }
        positions_list_builder.append(true);
        age_builder.append_option(row.age);
        height_builder.append_option(row.height);
        left_foot_builder.append_value(&row.left_foot);
        right_foot_builder.append_value(&row.right_foot);
        current_ability_builder.append_option(row.current_ability);
        potential_ability_builder.append_option(row.potential_ability);
        transfer_value_builder.append_option(row.transfer_value);
        asking_price_builder.append_option(row.asking_price);
        wage_builder.append_option(row.wage);
        contract_expiry_builder.append_option(row.contract_expiry.as_deref());
        appearances_start_builder.append_option(row.appearances_start);
        appearances_sub_builder.append_option(row.appearances_sub);
        minutes_builder.append_option(row.minutes);
        source_builder.append_value(row.source);
        goals_builder.append_option(row.goals);
        goals_per_90_builder.append_option(row.goals_per_90);
        goals_from_outside_the_box_builder.append_option(row.goals_from_outside_the_box);
        goals_from_outside_the_box_per_90_builder
            .append_option(row.goals_from_outside_the_box_per_90);
        xg_builder.append_option(row.xg);
        xg_per_90_builder.append_option(row.xg_per_90);
        np_xg_builder.append_option(row.np_xg);
        np_xg_per_90_builder.append_option(row.np_xg_per_90);
        xg_op_builder.append_option(row.xg_op);
        xg_op_per_90_builder.append_option(row.xg_op_per_90);
        xg_per_shot_builder.append_option(row.xg_per_shot);
        shots_builder.append_option(row.shots);
        shots_per_90_builder.append_option(row.shots_per_90);
        shots_from_outside_the_box_builder.append_option(row.shots_from_outside_the_box);
        shots_from_outside_the_box_per_90_builder
            .append_option(row.shots_from_outside_the_box_per_90);
        shots_on_target_builder.append_option(row.shots_on_target);
        shots_on_target_per_90_builder.append_option(row.shots_on_target_per_90);
        penalties_taken_builder.append_option(row.penalties_taken);
        penalties_taken_per_90_builder.append_option(row.penalties_taken_per_90);
        penalties_scored_builder.append_option(row.penalties_scored);
        penalties_scored_per_90_builder.append_option(row.penalties_scored_per_90);
        penalties_scored_ratio_builder.append_option(row.penalties_scored_ratio);
        free_kicks_builder.append_option(row.free_kicks);
        free_kicks_per_90_builder.append_option(row.free_kicks_per_90);
        minutes_per_goal_builder.append_option(row.minutes_per_goal);
        minutes_per_goal_or_assist_builder.append_option(row.minutes_per_goal_or_assist);
        assists_builder.append_option(row.assists);
        assists_per_90_builder.append_option(row.assists_per_90);
        xa_builder.append_option(row.xa);
        xa_per_90_builder.append_option(row.xa_per_90);
        chances_created_builder.append_option(row.chances_created);
        chances_created_per_90_builder.append_option(row.chances_created_per_90);
        clear_cut_chances_created_builder.append_option(row.clear_cut_chances_created);
        clear_cut_chances_created_per_90_builder
            .append_option(row.clear_cut_chances_created_per_90);
        key_passes_builder.append_option(row.key_passes);
        key_passes_per_90_builder.append_option(row.key_passes_per_90);
        open_play_key_passes_builder.append_option(row.open_play_key_passes);
        open_play_key_passes_per_90_builder.append_option(row.open_play_key_passes_per_90);
        crosses_attempted_builder.append_option(row.crosses_attempted);
        crosses_attempted_per_90_builder.append_option(row.crosses_attempted_per_90);
        crosses_completed_builder.append_option(row.crosses_completed);
        crosses_completed_per_90_builder.append_option(row.crosses_completed_per_90);
        cross_completion_ratio_builder.append_option(row.cross_completion_ratio);
        open_play_crosses_attempted_builder.append_option(row.open_play_crosses_attempted);
        open_play_crosses_attempted_per_90_builder
            .append_option(row.open_play_crosses_attempted_per_90);
        open_play_crosses_completed_builder.append_option(row.open_play_crosses_completed);
        open_play_crosses_completed_per_90_builder
            .append_option(row.open_play_crosses_completed_per_90);
        open_play_cross_completion_ratio_builder
            .append_option(row.open_play_cross_completion_ratio);
        minutes_per_assist_builder.append_option(row.minutes_per_assist);
        passes_attempted_builder.append_option(row.passes_attempted);
        passes_attempted_per_90_builder.append_option(row.passes_attempted_per_90);
        passes_completed_builder.append_option(row.passes_completed);
        passes_completed_per_90_builder.append_option(row.passes_completed_per_90);
        pass_completion_ratio_builder.append_option(row.pass_completion_ratio);
        progressive_passes_builder.append_option(row.progressive_passes);
        progressive_passes_per_90_builder.append_option(row.progressive_passes_per_90);
        dribbles_made_builder.append_option(row.dribbles_made);
        dribbles_made_per_90_builder.append_option(row.dribbles_made_per_90);
        distance_covered_builder.append_option(row.distance_covered);
        distance_covered_per_90_builder.append_option(row.distance_covered_per_90);
        high_intensity_sprints_builder.append_option(row.high_intensity_sprints);
        high_intensity_sprints_per_90_builder.append_option(row.high_intensity_sprints_per_90);
        possession_lost_builder.append_option(row.possession_lost);
        possession_lost_per_90_builder.append_option(row.possession_lost_per_90);
        tackles_attempted_builder.append_option(row.tackles_attempted);
        tackles_attempted_per_90_builder.append_option(row.tackles_attempted_per_90);
        tackles_completed_builder.append_option(row.tackles_completed);
        tackles_completed_per_90_builder.append_option(row.tackles_completed_per_90);
        tackle_completion_ratio_builder.append_option(row.tackle_completion_ratio);
        key_tackles_builder.append_option(row.key_tackles);
        key_tackles_per_90_builder.append_option(row.key_tackles_per_90);
        interceptions_builder.append_option(row.interceptions);
        interceptions_per_90_builder.append_option(row.interceptions_per_90);
        possession_won_builder.append_option(row.possession_won);
        possession_won_per_90_builder.append_option(row.possession_won_per_90);
        pressures_attempted_builder.append_option(row.pressures_attempted);
        pressures_attempted_per_90_builder.append_option(row.pressures_attempted_per_90);
        pressures_completed_builder.append_option(row.pressures_completed);
        pressures_completed_per_90_builder.append_option(row.pressures_completed_per_90);
        pressure_success_ratio_builder.append_option(row.pressure_success_ratio);
        blocks_builder.append_option(row.blocks);
        blocks_per_90_builder.append_option(row.blocks_per_90);
        shots_blocked_defending_builder.append_option(row.shots_blocked_defending);
        shots_blocked_defending_per_90_builder.append_option(row.shots_blocked_defending_per_90);
        clearances_builder.append_option(row.clearances);
        clearances_per_90_builder.append_option(row.clearances_per_90);
        headers_attempted_builder.append_option(row.headers_attempted);
        headers_attempted_per_90_builder.append_option(row.headers_attempted_per_90);
        headers_won_builder.append_option(row.headers_won);
        headers_won_per_90_builder.append_option(row.headers_won_per_90);
        headers_lost_builder.append_option(row.headers_lost);
        headers_lost_per_90_builder.append_option(row.headers_lost_per_90);
        headers_won_ratio_builder.append_option(row.headers_won_ratio);
        key_headers_builder.append_option(row.key_headers);
        key_headers_per_90_builder.append_option(row.key_headers_per_90);
        clean_sheets_builder.append_option(row.clean_sheets);
        clean_sheets_per_90_builder.append_option(row.clean_sheets_per_90);
        clean_sheets_ratio_builder.append_option(row.clean_sheets_ratio);
        goals_conceded_builder.append_option(row.goals_conceded);
        goals_conceded_per_90_builder.append_option(row.goals_conceded_per_90);
        saves_builder.append_option(row.saves);
        saves_per_90_builder.append_option(row.saves_per_90);
        save_ratio_builder.append_option(row.save_ratio);
        expected_save_percentage_builder.append_option(row.expected_save_percentage);
        xgp_builder.append_option(row.xgp);
        xgp_per_90_builder.append_option(row.xgp_per_90);
        saves_held_builder.append_option(row.saves_held);
        saves_held_per_90_builder.append_option(row.saves_held_per_90);
        saves_parried_builder.append_option(row.saves_parried);
        saves_parried_per_90_builder.append_option(row.saves_parried_per_90);
        saves_tipped_builder.append_option(row.saves_tipped);
        saves_tipped_per_90_builder.append_option(row.saves_tipped_per_90);
        penalties_faced_builder.append_option(row.penalties_faced);
        penalties_faced_per_90_builder.append_option(row.penalties_faced_per_90);
        penalties_saved_builder.append_option(row.penalties_saved);
        penalties_saved_per_90_builder.append_option(row.penalties_saved_per_90);
        penalties_saved_ratio_builder.append_option(row.penalties_saved_ratio);
        fouls_made_builder.append_option(row.fouls_made);
        fouls_made_per_90_builder.append_option(row.fouls_made_per_90);
        fouls_against_builder.append_option(row.fouls_against);
        fouls_against_per_90_builder.append_option(row.fouls_against_per_90);
        yellow_cards_builder.append_option(row.yellow_cards);
        yellow_cards_per_90_builder.append_option(row.yellow_cards_per_90);
        red_cards_builder.append_option(row.red_cards);
        red_cards_per_90_builder.append_option(row.red_cards_per_90);
        offsides_builder.append_option(row.offsides);
        offsides_per_90_builder.append_option(row.offsides_per_90);
        mistakes_leading_to_goal_builder.append_option(row.mistakes_leading_to_goal);
        mistakes_leading_to_goal_per_90_builder.append_option(row.mistakes_leading_to_goal_per_90);
        average_rating_builder.append_option(row.average_rating);
        player_of_the_match_builder.append_option(row.player_of_the_match);
        player_of_the_match_per_90_builder.append_option(row.player_of_the_match_per_90);
        games_won_builder.append_option(row.games_won);
        games_drawn_builder.append_option(row.games_drawn);
        games_lost_builder.append_option(row.games_lost);
        game_win_ratio_builder.append_option(row.game_win_ratio);
        team_goals_builder.append_option(row.team_goals);
        team_goals_per_90_builder.append_option(row.team_goals_per_90);
    }

    let batch = RecordBatch::try_new(
        schema,
        vec![
            Arc::new(uid_builder.finish()),
            Arc::new(name_builder.finish()),
            Arc::new(nation_builder.finish()),
            Arc::new(second_nation_builder.finish()),
            Arc::new(club_builder.finish()),
            Arc::new(division_builder.finish()),
            Arc::new(positions_builder.finish()),
            Arc::new(positions_list_builder.finish()),
            Arc::new(age_builder.finish()),
            Arc::new(height_builder.finish()),
            Arc::new(left_foot_builder.finish()),
            Arc::new(right_foot_builder.finish()),
            Arc::new(current_ability_builder.finish()),
            Arc::new(potential_ability_builder.finish()),
            Arc::new(transfer_value_builder.finish()),
            Arc::new(asking_price_builder.finish()),
            Arc::new(wage_builder.finish()),
            Arc::new(contract_expiry_builder.finish()),
            Arc::new(appearances_start_builder.finish()),
            Arc::new(appearances_sub_builder.finish()),
            Arc::new(minutes_builder.finish()),
            Arc::new(source_builder.finish()),
            Arc::new(goals_builder.finish()),
            Arc::new(goals_per_90_builder.finish()),
            Arc::new(goals_from_outside_the_box_builder.finish()),
            Arc::new(goals_from_outside_the_box_per_90_builder.finish()),
            Arc::new(xg_builder.finish()),
            Arc::new(xg_per_90_builder.finish()),
            Arc::new(np_xg_builder.finish()),
            Arc::new(np_xg_per_90_builder.finish()),
            Arc::new(xg_op_builder.finish()),
            Arc::new(xg_op_per_90_builder.finish()),
            Arc::new(xg_per_shot_builder.finish()),
            Arc::new(shots_builder.finish()),
            Arc::new(shots_per_90_builder.finish()),
            Arc::new(shots_from_outside_the_box_builder.finish()),
            Arc::new(shots_from_outside_the_box_per_90_builder.finish()),
            Arc::new(shots_on_target_builder.finish()),
            Arc::new(shots_on_target_per_90_builder.finish()),
            Arc::new(penalties_taken_builder.finish()),
            Arc::new(penalties_taken_per_90_builder.finish()),
            Arc::new(penalties_scored_builder.finish()),
            Arc::new(penalties_scored_per_90_builder.finish()),
            Arc::new(penalties_scored_ratio_builder.finish()),
            Arc::new(free_kicks_builder.finish()),
            Arc::new(free_kicks_per_90_builder.finish()),
            Arc::new(minutes_per_goal_builder.finish()),
            Arc::new(minutes_per_goal_or_assist_builder.finish()),
            Arc::new(assists_builder.finish()),
            Arc::new(assists_per_90_builder.finish()),
            Arc::new(xa_builder.finish()),
            Arc::new(xa_per_90_builder.finish()),
            Arc::new(chances_created_builder.finish()),
            Arc::new(chances_created_per_90_builder.finish()),
            Arc::new(clear_cut_chances_created_builder.finish()),
            Arc::new(clear_cut_chances_created_per_90_builder.finish()),
            Arc::new(key_passes_builder.finish()),
            Arc::new(key_passes_per_90_builder.finish()),
            Arc::new(open_play_key_passes_builder.finish()),
            Arc::new(open_play_key_passes_per_90_builder.finish()),
            Arc::new(crosses_attempted_builder.finish()),
            Arc::new(crosses_attempted_per_90_builder.finish()),
            Arc::new(crosses_completed_builder.finish()),
            Arc::new(crosses_completed_per_90_builder.finish()),
            Arc::new(cross_completion_ratio_builder.finish()),
            Arc::new(open_play_crosses_attempted_builder.finish()),
            Arc::new(open_play_crosses_attempted_per_90_builder.finish()),
            Arc::new(open_play_crosses_completed_builder.finish()),
            Arc::new(open_play_crosses_completed_per_90_builder.finish()),
            Arc::new(open_play_cross_completion_ratio_builder.finish()),
            Arc::new(minutes_per_assist_builder.finish()),
            Arc::new(passes_attempted_builder.finish()),
            Arc::new(passes_attempted_per_90_builder.finish()),
            Arc::new(passes_completed_builder.finish()),
            Arc::new(passes_completed_per_90_builder.finish()),
            Arc::new(pass_completion_ratio_builder.finish()),
            Arc::new(progressive_passes_builder.finish()),
            Arc::new(progressive_passes_per_90_builder.finish()),
            Arc::new(dribbles_made_builder.finish()),
            Arc::new(dribbles_made_per_90_builder.finish()),
            Arc::new(distance_covered_builder.finish()),
            Arc::new(distance_covered_per_90_builder.finish()),
            Arc::new(high_intensity_sprints_builder.finish()),
            Arc::new(high_intensity_sprints_per_90_builder.finish()),
            Arc::new(possession_lost_builder.finish()),
            Arc::new(possession_lost_per_90_builder.finish()),
            Arc::new(tackles_attempted_builder.finish()),
            Arc::new(tackles_attempted_per_90_builder.finish()),
            Arc::new(tackles_completed_builder.finish()),
            Arc::new(tackles_completed_per_90_builder.finish()),
            Arc::new(tackle_completion_ratio_builder.finish()),
            Arc::new(key_tackles_builder.finish()),
            Arc::new(key_tackles_per_90_builder.finish()),
            Arc::new(interceptions_builder.finish()),
            Arc::new(interceptions_per_90_builder.finish()),
            Arc::new(possession_won_builder.finish()),
            Arc::new(possession_won_per_90_builder.finish()),
            Arc::new(pressures_attempted_builder.finish()),
            Arc::new(pressures_attempted_per_90_builder.finish()),
            Arc::new(pressures_completed_builder.finish()),
            Arc::new(pressures_completed_per_90_builder.finish()),
            Arc::new(pressure_success_ratio_builder.finish()),
            Arc::new(blocks_builder.finish()),
            Arc::new(blocks_per_90_builder.finish()),
            Arc::new(shots_blocked_defending_builder.finish()),
            Arc::new(shots_blocked_defending_per_90_builder.finish()),
            Arc::new(clearances_builder.finish()),
            Arc::new(clearances_per_90_builder.finish()),
            Arc::new(headers_attempted_builder.finish()),
            Arc::new(headers_attempted_per_90_builder.finish()),
            Arc::new(headers_won_builder.finish()),
            Arc::new(headers_won_per_90_builder.finish()),
            Arc::new(headers_lost_builder.finish()),
            Arc::new(headers_lost_per_90_builder.finish()),
            Arc::new(headers_won_ratio_builder.finish()),
            Arc::new(key_headers_builder.finish()),
            Arc::new(key_headers_per_90_builder.finish()),
            Arc::new(clean_sheets_builder.finish()),
            Arc::new(clean_sheets_per_90_builder.finish()),
            Arc::new(clean_sheets_ratio_builder.finish()),
            Arc::new(goals_conceded_builder.finish()),
            Arc::new(goals_conceded_per_90_builder.finish()),
            Arc::new(saves_builder.finish()),
            Arc::new(saves_per_90_builder.finish()),
            Arc::new(save_ratio_builder.finish()),
            Arc::new(expected_save_percentage_builder.finish()),
            Arc::new(xgp_builder.finish()),
            Arc::new(xgp_per_90_builder.finish()),
            Arc::new(saves_held_builder.finish()),
            Arc::new(saves_held_per_90_builder.finish()),
            Arc::new(saves_parried_builder.finish()),
            Arc::new(saves_parried_per_90_builder.finish()),
            Arc::new(saves_tipped_builder.finish()),
            Arc::new(saves_tipped_per_90_builder.finish()),
            Arc::new(penalties_faced_builder.finish()),
            Arc::new(penalties_faced_per_90_builder.finish()),
            Arc::new(penalties_saved_builder.finish()),
            Arc::new(penalties_saved_per_90_builder.finish()),
            Arc::new(penalties_saved_ratio_builder.finish()),
            Arc::new(fouls_made_builder.finish()),
            Arc::new(fouls_made_per_90_builder.finish()),
            Arc::new(fouls_against_builder.finish()),
            Arc::new(fouls_against_per_90_builder.finish()),
            Arc::new(yellow_cards_builder.finish()),
            Arc::new(yellow_cards_per_90_builder.finish()),
            Arc::new(red_cards_builder.finish()),
            Arc::new(red_cards_per_90_builder.finish()),
            Arc::new(offsides_builder.finish()),
            Arc::new(offsides_per_90_builder.finish()),
            Arc::new(mistakes_leading_to_goal_builder.finish()),
            Arc::new(mistakes_leading_to_goal_per_90_builder.finish()),
            Arc::new(average_rating_builder.finish()),
            Arc::new(player_of_the_match_builder.finish()),
            Arc::new(player_of_the_match_per_90_builder.finish()),
            Arc::new(games_won_builder.finish()),
            Arc::new(games_drawn_builder.finish()),
            Arc::new(games_lost_builder.finish()),
            Arc::new(game_win_ratio_builder.finish()),
            Arc::new(team_goals_builder.finish()),
            Arc::new(team_goals_per_90_builder.finish()),
        ],
    )
    .map_err(|e| IngestError::Arrow(e))?;

    Ok(batch)
}

fn validate_headers(headers: &csv::StringRecord) -> Result<(), IngestError> {
    // Each group lists acceptable header names. At least one per group must exist.
    let required: &[&[&str]] = &[
        &["Unique ID"],
        &["Player"],
        &["Nation"],
        &["2nd Nat"],
        &["Club"],
        &["Position"],
        &["Age"],
        &["Height"],
        &["Left Foot"],
        &["Right Foot"],
        &["Transfer Value"],
        &["Wage"],
        &["Expires"],
        &["Appearances"],
        &["Minutes"],
        &["Goals"],
        &["Goals From Outside The Box"],
        &["xG"],
        &["NP-xG"],
        &["xG-OP"],
        &["xG/shot"],
        &["Shots"],
        &["Shots From Outside The Box Per 90 minutes"],
        &["ShT", "Shots on Target"],
        &["Pens", "Penalties Taken"],
        &["Pens S", "Penalties Scored"],
        &["Free Kick Shots"],
        &["Assists"],
        &["xA"],
        &["Ch C/90", "Chances Created per 90"],
        &["CCC", "Clear Cut Chances Created"],
        &["Key", "Key Passes"],
        &["OP-KP/90", "Open Play Key Passes per 90"],
        &["Cr A", "Crosses Attempted"],
        &["Cr C", "Crosses Completed"],
        &["OP-Crs A", "Open Play Crosses Attempted"],
        &["OP-Crs C", "Open Play Crosses Completed"],
        &["Pas A", "Passes Attempted"],
        &["Ps C", "Passes Completed", "Pas C"],
        &["PsP"],
        &["Drb", "Dribbles"],
        &["Distance"],
        &["Sprints/90"],
        &[
            "Poss Lost/90",
            "Possession Lost per 90",
            "Possession Lost per 90",
        ],
        &["Tck A", "Tackles Attempted"],
        &["Tck C", "Tackled Completed", "Tackles Completed"],
        &["K Tck", "Key Tackles"],
        &["Itc", "Interceptions"],
        &[
            "Poss Won/90",
            "Possession Won per 90",
            "Possession Won per 90",
        ],
        &["Pres A"],
        &["Pres C"],
        &["Blk"],
        &["Shts Blckd"],
        &["Clearances"],
        &["Hdrs A", "Headers Attempted"],
        &["Hdrs", "Headers Won"],
        &["Hdrs L/90", "Headers Lost per 90"],
        &["K Hdrs/90", "Key Headers per 90"],
        &["Clean Sheets"],
        &["Goals Conceded"],
        &["Saves/90", "Saves per 90"],
        &["xSv %", "Expected Save Percentage"],
        &["xGP"],
        &["Svh", "Saves Held"],
        &["Svp", "Saves Parried"],
        &["Svt", "Saves Tipped"],
        &["Pens Faced", "Penalties Faced"],
        &["Pens Saved", "Penalties Saved"],
        &["Fouls Made"],
        &["Fouls Against"],
        &["Yel", "Yellow Cards"],
        &["Red cards"],
        &["Off"],
        &["MLG", "Mistakes Leading to Goals"],
        &["Rating"],
        &["PoM", "Player of the Match"],
        &["Games Won"],
        &["Games Drawn"],
        &["Games Lost"],
        &["Team Goals"],
    ];
    for group in required {
        let found = group.iter().any(|name| headers.iter().any(|h| h == *name));
        if !found {
            return Err(IngestError::InvalidCsv(format!(
                "Missing required column: need one of [{}]",
                group.join(" | ")
            )));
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
