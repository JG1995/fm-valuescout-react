use std::collections::{HashMap, HashSet};
use serde::Serialize;
use arrow::array::{Array, Int64Array, Int8Array, StringArray};
use arrow::record_batch::RecordBatch;

use crate::archetype_loader::{Archetype, MetricWeight};
use crate::state::PrecomputedData;
use crate::tactics::Tactic;
use crate::league_strength;
use crate::percentile::filter_by_all_positions;
use crate::scoring::compute_quality_score;

#[derive(Debug, Serialize)]
pub struct LineupAssignment {
    pub node_id: String,
    pub position_ip: String,
    pub position_op: String,
    pub archetype_ip: String,
    pub archetype_op: String,
    pub player_uid: i64,
    pub player_name: String,
    pub player_club: String,
    pub quality_score: f64,
    pub ip_quality: f64,
    pub op_quality: f64,
}

#[derive(Debug, Serialize)]
pub struct OptimizedLineup {
    pub tactic_name: String,
    pub total_score: f64,
    pub assignments: Vec<LineupAssignment>,
    pub unassigned_nodes: Vec<String>,
}

struct NodeMeta {
    node_id: String,
    ip_pos: String,
    op_pos: String,
    ip_arch: Option<(String, String)>,
    op_arch: Option<(String, String)>,
}

type UidRowMap = HashMap<i64, usize>;

fn uid_row_map(batch: &RecordBatch) -> UidRowMap {
    let uid_idx = batch.schema().index_of("uid").unwrap();
    let uid_arr = batch.column(uid_idx).as_any().downcast_ref::<Int64Array>().unwrap();
    let mut map = UidRowMap::new();
    for i in 0..batch.num_rows() {
        map.insert(uid_arr.value(i), i);
    }
    map
}

type PctBatchMap = HashMap<String, RecordBatch>;
type UidRowCache = HashMap<String, UidRowMap>;

fn resolve_uid_row<'a>(
    pos: &str,
    uid: i64,
    uid_cache: &'a UidRowCache,
    all_uid_map: &'a UidRowMap,
    pct_by_pos: &'a PctBatchMap,
    pct_all: &'a RecordBatch,
) -> Option<(&'a RecordBatch, usize)> {
    if let Some(map) = uid_cache.get(pos) {
        if let Some(&row) = map.get(&uid) {
            return pct_by_pos.get(pos).map(|batch| (batch, row));
        }
    }
    if let Some(&row) = all_uid_map.get(&uid) {
        return Some((pct_all, row));
    }
    None
}

pub fn optimize(
    data: &PrecomputedData,
    tactic: &Tactic,
    archetypes: &[Archetype],
) -> OptimizedLineup {
    let lmmap = build_league_mult_map(&data.raw);
    let pinfo = build_player_info(&data.raw);
    let squad_uids = get_squad_uids(&data.raw);

    let arch_lookup = build_archetype_lookup(archetypes);

    let mut pct_by_pos: PctBatchMap = HashMap::new();
    for (pos, batch) in &data.percentiles_by_position {
        pct_by_pos.insert(pos.clone(), batch.clone());
    }
    let pct_all = &data.percentiles_all;

    let mut uid_cache: UidRowCache = HashMap::new();
    for (pos, batch) in &pct_by_pos {
        uid_cache.insert(pos.clone(), uid_row_map(batch));
    }
    let all_uid_map = uid_row_map(pct_all);

    let mut unassigned_nodes: Vec<String> = Vec::new();

    let opt_nodes: Vec<NodeMeta> = tactic
        .nodes
        .iter()
        .enumerate()
        .filter_map(|(_idx, node)| {
            let ip_arch = node
                .in_possession
                .assigned_archetype
                .as_ref()
                .map(|a| (a.name.clone(), a.phase.clone()));
            let op_arch = node
                .out_of_possession
                .assigned_archetype
                .as_ref()
                .map(|a| (a.name.clone(), a.phase.clone()));

            if ip_arch.is_none() && op_arch.is_none() {
                unassigned_nodes.push(node.id.clone());
                return None;
            }

            Some(NodeMeta {
                node_id: node.id.clone(),
                ip_pos: node.in_possession.resolved_position.clone(),
                op_pos: node.out_of_possession.resolved_position.clone(),
                ip_arch,
                op_arch,
            })
        })
        .collect();

    if opt_nodes.is_empty() || squad_uids.is_empty() {
        return OptimizedLineup {
            tactic_name: tactic.name.clone(),
            total_score: 0.0,
            assignments: vec![],
            unassigned_nodes,
        };
    }

    let mut score_rows: Vec<Vec<f64>> = Vec::new();
    let mut detail_rows: Vec<Vec<Option<(f64, f64)>>> = Vec::new();

    for meta in &opt_nodes {
        let positions = vec![meta.ip_pos.clone(), meta.op_pos.clone()];
        let filtered = filter_by_all_positions(&data.raw, &positions);
        let eligible: HashSet<i64> = batch_uid_set(&filtered);

        let mut row = vec![f64::INFINITY; squad_uids.len()];
        let mut detail = vec![None; squad_uids.len()];

        for (j, &uid) in squad_uids.iter().enumerate() {
            if !eligible.contains(&uid) {
                continue;
            }

            let league_mult = lmmap.get(&uid).copied().unwrap_or(1.0);

            let ip_qual = match &meta.ip_arch {
                Some(key) => {
                    let metrics = arch_lookup.get(key);
                    let batch_and_row = resolve_uid_row(
                        &meta.ip_pos,
                        uid,
                        &uid_cache,
                        &all_uid_map,
                        &pct_by_pos,
                        pct_all,
                    );
                    match (metrics, batch_and_row) {
                        (Some(m), Some((batch, row_idx))) => {
                            compute_quality_score(m, batch, row_idx)
                        }
                        _ => 0.0,
                    }
                }
                None => 0.0,
            };

            let op_qual = match &meta.op_arch {
                Some(key) => {
                    let metrics = arch_lookup.get(key);
                    let batch_and_row = resolve_uid_row(
                        &meta.op_pos,
                        uid,
                        &uid_cache,
                        &all_uid_map,
                        &pct_by_pos,
                        pct_all,
                    );
                    match (metrics, batch_and_row) {
                        (Some(m), Some((batch, row_idx))) => {
                            compute_quality_score(m, batch, row_idx)
                        }
                        _ => 0.0,
                    }
                }
                None => 0.0,
            };

            let ip_qual_adj = ip_qual * league_mult;
            let op_qual_adj = op_qual * league_mult;

            let total_w = if meta.ip_arch.is_some() && meta.op_arch.is_some() {
                2.0
            } else {
                1.0
            };
            let blended = (ip_qual_adj + op_qual_adj) / total_w;

            row[j] = -blended;
            detail[j] = Some((ip_qual_adj, op_qual_adj));
        }

        score_rows.push(row);
        detail_rows.push(detail);
    }

    let n_nodes = opt_nodes.len();
    let n_players = squad_uids.len();
    let n = n_nodes.max(n_players);

    let mut cost = vec![vec![0.0f64; n]; n];
    for i in 0..n_nodes {
        for j in 0..n_players {
            cost[i][j] = score_rows[i][j];
        }
    }

    let assignment = hungarian_solve(&cost);

    let mut assignments = Vec::new();
    let mut total = 0.0;

    for (i, meta) in opt_nodes.iter().enumerate() {
        let j = assignment[i];
        if j < n_players && score_rows[i][j] < f64::INFINITY {
            let uid = squad_uids[j];
            let (ip_raw, op_raw) = detail_rows[i][j].unwrap_or((0.0, 0.0));
            let neg_cost = -score_rows[i][j];

            let player = pinfo.get(&uid);

            assignments.push(LineupAssignment {
                node_id: meta.node_id.clone(),
                position_ip: meta.ip_pos.clone(),
                position_op: meta.op_pos.clone(),
                archetype_ip: meta.ip_arch.as_ref().map(|a| a.0.clone()).unwrap_or_default(),
                archetype_op: meta.op_arch.as_ref().map(|a| a.0.clone()).unwrap_or_default(),
                player_uid: uid,
                player_name: player.map(|p| p.0.clone()).unwrap_or_default(),
                player_club: player.map(|p| p.1.clone()).unwrap_or_default(),
                quality_score: neg_cost,
                ip_quality: ip_raw,
                op_quality: op_raw,
            });
            total += neg_cost;
        } else if meta.ip_arch.is_none() && meta.op_arch.is_none() {
            unassigned_nodes.push(meta.node_id.clone());
        }
    }

    OptimizedLineup {
        tactic_name: tactic.name.clone(),
        total_score: total,
        assignments,
        unassigned_nodes,
    }
}

fn hungarian_solve(cost: &[Vec<f64>]) -> Vec<usize> {
    let n = cost.len();
    if n == 0 {
        return vec![];
    }

    let mut u = vec![0.0f64; n + 1];
    let mut v = vec![0.0f64; n + 1];
    let mut p = vec![0usize; n + 1];
    let mut way = vec![0usize; n + 1];

    for i in 1..=n {
        p[0] = i;
        let mut j0 = 0usize;
        let mut minv = vec![f64::INFINITY; n + 1];
        let mut used = vec![false; n + 1];

        loop {
            used[j0] = true;
            let i0 = p[j0];
            let mut delta = f64::INFINITY;
            let mut j1 = 0usize;

            for j in 1..=n {
                if !used[j] {
                    let cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
                    if cur < minv[j] {
                        minv[j] = cur;
                        way[j] = j0;
                    }
                    if minv[j] < delta {
                        delta = minv[j];
                        j1 = j;
                    }
                }
            }

            for j in 0..=n {
                if used[j] {
                    u[p[j]] += delta;
                    v[j] -= delta;
                } else {
                    minv[j] -= delta;
                }
            }

            j0 = j1;
            if p[j0] == 0 {
                break;
            }
        }

        loop {
            let j1 = way[j0];
            p[j0] = p[j1];
            j0 = j1;
            if j0 == 0 {
                break;
            }
        }
    }

    let mut assignment = vec![0usize; n];
    for j in 1..=n {
        let i = p[j];
        if i > 0 {
            assignment[i - 1] = j - 1;
        }
    }

    assignment
}

fn build_archetype_lookup(archetypes: &[Archetype]) -> HashMap<(String, String), Vec<MetricWeight>> {
    let mut map = HashMap::new();
    for a in archetypes {
        if a.phase == "Both" {
            let metrics = a.metrics.clone();
            map.insert((a.name.clone(), "In-Possession".to_string()), metrics.clone());
            map.insert((a.name.clone(), "Out-of-Possession".to_string()), metrics.clone());
            map.insert((a.name.clone(), "Both".to_string()), metrics);
        } else {
            map.insert((a.name.clone(), a.phase.clone()), a.metrics.clone());
        }
    }
    map
}

fn build_league_mult_map(raw: &RecordBatch) -> HashMap<i64, f64> {
    let uid_idx = raw.schema().index_of("uid").unwrap();
    let div_idx = raw.schema().index_of("division").unwrap();
    let uid_arr = raw
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    let div_arr = raw
        .column(div_idx)
        .as_any()
        .downcast_ref::<StringArray>()
        .unwrap();

    let mut map = HashMap::new();
    for i in 0..raw.num_rows() {
        let uid = uid_arr.value(i);
        let div = div_arr.value(i);
        map.insert(uid, league_strength::multiplier(div));
    }
    map
}

fn build_player_info(raw: &RecordBatch) -> HashMap<i64, (String, String)> {
    let uid_idx = raw.schema().index_of("uid").unwrap();
    let name_idx = raw.schema().index_of("name").unwrap();
    let club_idx = raw.schema().index_of("club").unwrap();
    let uid_arr = raw
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    let name_arr = raw
        .column(name_idx)
        .as_any()
        .downcast_ref::<StringArray>()
        .unwrap();
    let club_arr = raw
        .column(club_idx)
        .as_any()
        .downcast_ref::<StringArray>()
        .unwrap();

    let mut map = HashMap::new();
    for i in 0..raw.num_rows() {
        let uid = uid_arr.value(i);
        map.insert(
            uid,
            (name_arr.value(i).to_string(), club_arr.value(i).to_string()),
        );
    }
    map
}

fn get_squad_uids(raw: &RecordBatch) -> Vec<i64> {
    let source_idx = raw.schema().index_of("source").unwrap();
    let uid_idx = raw.schema().index_of("uid").unwrap();
    let src_arr = raw
        .column(source_idx)
        .as_any()
        .downcast_ref::<Int8Array>()
        .unwrap();
    let uid_arr = raw
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();

    let mut uids = Vec::new();
    for i in 0..raw.num_rows() {
        if src_arr.value(i) == 1 {
            uids.push(uid_arr.value(i));
        }
    }
    uids
}

fn batch_uid_set(batch: &RecordBatch) -> HashSet<i64> {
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
