use std::collections::HashMap;
use serde::Serialize;
use tauri::{AppHandle, State};
use arrow::array::{Array, Float64Array, Int64Array, ListArray, StringArray};

use crate::archetype_loader::{Archetype, MetricWeight, ArchetypeProvenance};
use crate::scoring::compute_quality_score;
use crate::state::AppState;
use crate::tactics;
use crate::squad_config;

#[derive(Debug, Clone, Serialize)]
pub struct TacticalFitResult {
    pub position: String,
    pub op_position: String,
    pub ip_archetype_name: Option<String>,
    pub op_archetype_name: Option<String>,
    pub quality_score: f64,
}

#[derive(Debug, Clone, Serialize)]
pub struct TacticalFitData {
    pub fit: Option<TacticalFitResult>,
    pub reason: Option<String>,
}

#[tauri::command]
pub fn get_player_tactical_fit(
    app: AppHandle,
    state: State<AppState>,
    uid: i64,
) -> Result<TacticalFitData, String> {
    let config = squad_config::load(&app);
    let tactic_id = match config.selected_tactic_id {
        Some(id) => id,
        None => {
            return Ok(TacticalFitData {
                fit: None,
                reason: Some("no-tactic".into()),
            })
        }
    };

    let all_tactics = tactics::load_tactics(&app);
    let tactic = match all_tactics.iter().find(|t| t.id == tactic_id) {
        Some(t) => t,
        None => {
            return Ok(TacticalFitData {
                fit: None,
                reason: Some("no-tactic".into()),
            })
        }
    };

    let guard = state
        .players
        .read()
        .map_err(|e| format!("State lock error: {e}"))?;
    let data = guard
        .as_ref()
        .ok_or("No data imported")?;

    let (player_row, positions_list) = find_player_positions(&data.raw, uid)?;
    let league_mult = {
        let div = read_str_col(&data.raw, "division", player_row).unwrap_or("");
        crate::league_strength::multiplier(div)
    };

    let arch_guard = state
        .archetypes
        .read()
        .map_err(|e| format!("State lock error: {e}"))?;
    let arch_lookup = build_archetype_lookup(&arch_guard);
    let pos_arch_index = build_position_archetype_index(&arch_guard);

    let pct_by_pos_uid_maps = build_pct_uid_maps(&data.percentiles_by_position);
    let all_uid_map = build_uid_map(&data.percentiles_all);

    let mut best_fit: Option<TacticalFitResult> = None;

    for node in &tactic.nodes {
        let ip_pos = &node.in_possession.resolved_position;
        let op_pos = &node.out_of_possession.resolved_position;

        if !positions_list.contains(ip_pos) || !positions_list.contains(op_pos) {
            continue;
        }

        let (ip_score, ip_name) = resolve_phase_score(
            &node.in_possession.assigned_archetype,
            ip_pos,
            "In-Possession",
            uid,
            &arch_lookup,
            &pos_arch_index,
            data,
            &pct_by_pos_uid_maps,
            &all_uid_map,
            league_mult,
        );

        let (op_score, op_name) = resolve_phase_score(
            &node.out_of_possession.assigned_archetype,
            op_pos,
            "Out-of-Possession",
            uid,
            &arch_lookup,
            &pos_arch_index,
            data,
            &pct_by_pos_uid_maps,
            &all_uid_map,
            league_mult,
        );

        let total_weight = if ip_name.is_some() { 1.0 } else { 0.0 }
            + if op_name.is_some() { 1.0 } else { 0.0 };

        if total_weight == 0.0 {
            continue;
        }

        let blended = (ip_score + op_score) / total_weight;

        if best_fit
            .as_ref()
            .map_or(true, |b| blended > b.quality_score)
        {
            best_fit = Some(TacticalFitResult {
                position: ip_pos.clone(),
                op_position: op_pos.clone(),
                ip_archetype_name: ip_name,
                op_archetype_name: op_name,
                quality_score: blended,
            });
        }
    }

    Ok(TacticalFitData {
        fit: best_fit.clone(),
        reason: if best_fit.is_none() {
            Some("no-fit".into())
        } else {
            None
        },
    })
}

fn resolve_phase_score(
    assigned_archetype: &Option<tactics::ArchetypeRef>,
    position: &str,
    phase_label: &str,
    uid: i64,
    arch_lookup: &HashMap<(String, String), Vec<MetricWeight>>,
    pos_arch_index: &HashMap<(String, String), Vec<String>>,
    data: &crate::state::PrecomputedData,
    pct_by_pos_uid_maps: &HashMap<String, HashMap<i64, usize>>,
    all_uid_map: &HashMap<i64, usize>,
    league_mult: f64,
) -> (f64, Option<String>) {
    if let Some(ref arch_ref) = assigned_archetype {
        let metrics = arch_lookup
            .get(&(arch_ref.name.clone(), arch_ref.phase.clone()))
            .or_else(|| {
                if arch_ref.phase == "Both" {
                    arch_lookup
                        .get(&(arch_ref.name.clone(), phase_label.to_string()))
                } else {
                    None
                }
            });

        if let Some(metrics) = metrics {
            let batch_and_row = resolve_pct_row(
                position,
                uid,
                pct_by_pos_uid_maps,
                all_uid_map,
                &data.percentiles_by_position,
                &data.percentiles_all,
            );

            if let Some((batch, row)) = batch_and_row {
                let q = compute_quality_score(metrics, batch, row) * league_mult;
                return (q, Some(arch_ref.name.clone()));
            }
        }
    }

    find_best_archetype_score(
        position,
        phase_label,
        uid,
        &data.archetype_scores,
        pos_arch_index,
        league_mult,
    )
}

fn find_best_archetype_score(
    position: &str,
    phase: &str,
    uid: i64,
    archetype_scores: &HashMap<(String, String), arrow::record_batch::RecordBatch>,
    pos_arch_index: &HashMap<(String, String), Vec<String>>,
    league_mult: f64,
) -> (f64, Option<String>) {
    let key = (position.to_string(), phase.to_string());
    let valid_names = match pos_arch_index.get(&key) {
        Some(names) => names,
        None => return (0.0, None),
    };

    let mut best_score: f64 = -1.0;
    let mut best_name: Option<String> = None;

    for name in valid_names {
        let batch = match archetype_scores.get(&(name.clone(), phase.to_string())) {
            Some(b) => b,
            None => continue,
        };

        let uid_arr = batch
            .column(0)
            .as_any()
            .downcast_ref::<Int64Array>()
            .unwrap();
        let row = match (0..batch.num_rows()).find(|&i| uid_arr.value(i) == uid) {
            Some(r) => r,
            None => continue,
        };

        let quality_col = batch
            .column(3)
            .as_any()
            .downcast_ref::<Float64Array>()
            .unwrap();
        let adj = quality_col.value(row) * league_mult;

        if adj > best_score {
            best_score = adj;
            best_name = Some(name.clone());
        }
    }

    if best_score >= 0.0 {
        (best_score, best_name)
    } else {
        (0.0, None)
    }
}

fn build_position_archetype_index(
    archetypes: &[Archetype],
) -> HashMap<(String, String), Vec<String>> {
    let mut map: HashMap<(String, String), Vec<String>> = HashMap::new();
    for a in archetypes {
        if a.provenance == ArchetypeProvenance::User {
            continue;
        }
        let phases: Vec<&str> = if a.phase == "Both" {
            vec!["In-Possession", "Out-of-Possession"]
        } else {
            vec![a.phase.as_str()]
        };
        for pos in &a.positions {
            for phase in &phases {
                let key = (pos.clone(), phase.to_string());
                map.entry(key).or_default().push(a.name.clone());
            }
        }
    }
    map
}

fn build_archetype_lookup(
    archetypes: &[Archetype],
) -> HashMap<(String, String), Vec<MetricWeight>> {
    let mut map = HashMap::new();
    for a in archetypes {
        if a.phase == "Both" {
            let metrics = a.metrics.clone();
            map.insert(
                (a.name.clone(), "In-Possession".to_string()),
                metrics.clone(),
            );
            map.insert(
                (a.name.clone(), "Out-of-Possession".to_string()),
                metrics.clone(),
            );
            map.insert((a.name.clone(), "Both".to_string()), metrics);
        } else {
            map.insert((a.name.clone(), a.phase.clone()), a.metrics.clone());
        }
    }
    map
}

fn resolve_pct_row<'a>(
    position: &str,
    uid: i64,
    pct_by_pos_uid_maps: &'a HashMap<String, HashMap<i64, usize>>,
    all_uid_map: &'a HashMap<i64, usize>,
    pct_by_pos: &'a HashMap<String, arrow::record_batch::RecordBatch>,
    pct_all: &'a arrow::record_batch::RecordBatch,
) -> Option<(&'a arrow::record_batch::RecordBatch, usize)> {
    if let Some(pos_map) = pct_by_pos_uid_maps.get(position) {
        if let Some(&row) = pos_map.get(&uid) {
            return pct_by_pos.get(position).map(|batch| (batch, row));
        }
    }
    all_uid_map
        .get(&uid)
        .map(|&row| (pct_all, row))
}

fn find_player_positions(
    batch: &arrow::record_batch::RecordBatch,
    uid: i64,
) -> Result<(usize, Vec<String>), String> {
    let uid_idx = batch
        .schema()
        .index_of("uid")
        .map_err(|_| "Schema missing 'uid'")?;
    let uid_arr = batch
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .ok_or("uid column is not Int64")?;

    let row = (0..batch.num_rows())
        .find(|&i| uid_arr.value(i) == uid)
        .ok_or_else(|| format!("Player with uid {uid} not found"))?;

    let list_idx = batch
        .schema()
        .index_of("positions_list")
        .map_err(|_| "Schema missing 'positions_list'")?;
    let list_arr = batch
        .column(list_idx)
        .as_any()
        .downcast_ref::<ListArray>()
        .ok_or("positions_list is not ListArray")?;
    let values = list_arr
        .values()
        .as_any()
        .downcast_ref::<StringArray>()
        .ok_or("positions_list values not StringArray")?;
    let offsets = list_arr.offsets();

    let start = offsets[row] as usize;
    let end = offsets[row + 1] as usize;
    let positions: Vec<String> = (start..end).map(|i| values.value(i).to_string()).collect();

    Ok((row, positions))
}

fn build_uid_map(batch: &arrow::record_batch::RecordBatch) -> HashMap<i64, usize> {
    let uid_idx = batch.schema().index_of("uid").unwrap();
    let uid_arr = batch
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    let mut map = HashMap::new();
    for i in 0..batch.num_rows() {
        map.insert(uid_arr.value(i), i);
    }
    map
}

fn build_pct_uid_maps(
    pct_by_pos: &HashMap<String, arrow::record_batch::RecordBatch>,
) -> HashMap<String, HashMap<i64, usize>> {
    let mut result = HashMap::new();
    for (pos, batch) in pct_by_pos {
        result.insert(pos.clone(), build_uid_map(batch));
    }
    result
}

fn read_str_col<'a>(
    batch: &'a arrow::record_batch::RecordBatch,
    col_name: &str,
    row: usize,
) -> Option<&'a str> {
    let idx = batch.schema().index_of(col_name).ok()?;
    let col = batch.column(idx);
    if col.is_null(row) {
        return None;
    }
    col.as_any()
        .downcast_ref::<StringArray>()
        .map(|a| a.value(row))
}
