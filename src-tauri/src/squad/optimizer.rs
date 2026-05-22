use std::collections::{HashMap, HashSet};
use serde::Serialize;
use arrow::array::{Int64Array, Int8Array, StringArray};
use arrow::record_batch::RecordBatch;

use crate::archetype::model::Archetype;
use crate::state::PrecomputedData;
use crate::squad::tactic::Tactic;
use crate::analysis::league;
use crate::analysis::percentile::filter_by_all_positions;
use crate::analysis::scoring::compute_quality_score;
use crate::data::arrow as ah;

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
type PctBatchMap = HashMap<String, RecordBatch>;
type UidRowCache = HashMap<String, UidRowMap>;

pub fn optimize(
    data: &PrecomputedData,
    tactic: &Tactic,
    archetypes: &[Archetype],
) -> OptimizedLineup {
    let lmmap = build_league_mult_map(&data.raw);
    let pinfo = build_player_info(&data.raw);
    let squad_uids = get_squad_uids(&data.raw);

    let arch_lookup = crate::archetype::model::build_archetype_lookup(archetypes);

    let mut pct_by_pos: PctBatchMap = HashMap::new();
    for (pos, batch) in &data.percentiles_by_position {
        pct_by_pos.insert(pos.clone(), batch.clone());
    }
    let pct_all = &data.percentiles_all;

    let mut uid_cache: UidRowCache = HashMap::new();
    for (pos, batch) in &pct_by_pos {
        uid_cache.insert(pos.clone(), ah::build_uid_map(batch));
    }
    let all_uid_map = ah::build_uid_map(pct_all);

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
        let eligible: HashSet<i64> = ah::build_uid_set(&filtered);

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
                    let batch_and_row = ah::resolve_pct_row(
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
                    let batch_and_row = ah::resolve_pct_row(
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

fn build_league_mult_map(raw: &RecordBatch) -> HashMap<i64, f64> {
    let uid_idx = match raw.schema().index_of("uid") {
        Ok(i) => i,
        Err(_) => return HashMap::new(),
    };
    let div_idx = match raw.schema().index_of("division") {
        Ok(i) => i,
        Err(_) => return HashMap::new(),
    };
    let uid_arr = match raw
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
    {
        Some(a) => a,
        None => return HashMap::new(),
    };
    let div_arr = match raw
        .column(div_idx)
        .as_any()
        .downcast_ref::<StringArray>()
    {
        Some(a) => a,
        None => return HashMap::new(),
    };

    let mut map = HashMap::new();
    for i in 0..raw.num_rows() {
        let uid = uid_arr.value(i);
        let div = div_arr.value(i);
        map.insert(uid, league::multiplier(div));
    }
    map
}

fn build_player_info(raw: &RecordBatch) -> HashMap<i64, (String, String)> {
    let uid_idx = match raw.schema().index_of("uid") {
        Ok(i) => i,
        Err(_) => return HashMap::new(),
    };
    let name_idx = match raw.schema().index_of("name") {
        Ok(i) => i,
        Err(_) => return HashMap::new(),
    };
    let club_idx = match raw.schema().index_of("club") {
        Ok(i) => i,
        Err(_) => return HashMap::new(),
    };
    let uid_arr = match raw
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
    {
        Some(a) => a,
        None => return HashMap::new(),
    };
    let name_arr = match raw
        .column(name_idx)
        .as_any()
        .downcast_ref::<StringArray>()
    {
        Some(a) => a,
        None => return HashMap::new(),
    };
    let club_arr = match raw
        .column(club_idx)
        .as_any()
        .downcast_ref::<StringArray>()
    {
        Some(a) => a,
        None => return HashMap::new(),
    };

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
    let source_idx = match raw.schema().index_of("source") {
        Ok(i) => i,
        Err(_) => return Vec::new(),
    };
    let uid_idx = match raw.schema().index_of("uid") {
        Ok(i) => i,
        Err(_) => return Vec::new(),
    };
    let src_arr = match raw
        .column(source_idx)
        .as_any()
        .downcast_ref::<Int8Array>()
    {
        Some(a) => a,
        None => return Vec::new(),
    };
    let uid_arr = match raw
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
    {
        Some(a) => a,
        None => return Vec::new(),
    };

    let mut uids = Vec::new();
    for i in 0..raw.num_rows() {
        if src_arr.value(i) == 1 {
            uids.push(uid_arr.value(i));
        }
    }
    uids
}

#[cfg(test)]
mod tests {
    use super::*;
    use arrow::array::{Int64Array, Int8Array, StringArray};
    use arrow::datatypes::{DataType, Field, Schema};
    use std::sync::Arc;
    use crate::squad::tactic::{ArchetypeRef, FormationNode, PhaseData};

    static LEAGUE_INIT: std::sync::Once = std::sync::Once::new();
    fn ensure_league_init() {
        LEAGUE_INIT.call_once(|| {
            crate::analysis::league::init();
        });
    }

    // ── hungarian_solve ─────────────────────────────────────────────────

    #[test]
    fn hungarian_2x2_optimal() {
        // [1, 3]
        // [3, 1]
        // Optimal: row 0 → col 0 (1), row 1 → col 1 (1)
        let cost = vec![vec![1.0, 3.0], vec![3.0, 1.0]];
        let assignment = hungarian_solve(&cost);
        assert_eq!(assignment.len(), 2);
        assert_eq!(assignment[0], 0);
        assert_eq!(assignment[1], 1);
    }

    #[test]
    fn hungarian_3x3_optimal() {
        // [1, 2, 3]
        // [2, 1, 3]
        // [3, 2, 1]
        // Optimal: 0→0, 1→1, 2→2 (total cost 3)
        let cost = vec![
            vec![1.0, 2.0, 3.0],
            vec![2.0, 1.0, 3.0],
            vec![3.0, 2.0, 1.0],
        ];
        let assignment = hungarian_solve(&cost);
        assert_eq!(assignment.len(), 3);
        let total: f64 = (0..3).map(|i| cost[i][assignment[i]]).sum();
        assert!((total - 3.0).abs() < 1e-10, "total cost should be 3.0, got {total}");
    }

    #[test]
    fn hungarian_empty() {
        let cost: Vec<Vec<f64>> = vec![];
        let assignment = hungarian_solve(&cost);
        assert!(assignment.is_empty());
    }

    #[test]
    fn hungarian_1x1() {
        let cost = vec![vec![5.0]];
        let assignment = hungarian_solve(&cost);
        assert_eq!(assignment, vec![0]);
    }

    #[test]
    fn hungarian_rectangular_more_cols_than_rows() {
        // 2 rows, 3 cols → padded to 3x3
        // [1, 5, 3]
        // [4, 2, 6]
        // Optimal: 0→0 (1), 1→1 (2)
        let cost = vec![vec![1.0, 5.0, 3.0], vec![4.0, 2.0, 6.0]];
        let assignment = hungarian_solve(&cost);
        assert_eq!(assignment.len(), 2);
        let total: f64 = (0..2).map(|i| cost[i][assignment[i]]).sum();
        assert!((total - 3.0).abs() < 1e-10, "total cost should be 3.0, got {total}");
    }

    #[test]
    fn hungarian_all_same_cost() {
        let cost = vec![vec![1.0, 1.0], vec![1.0, 1.0]];
        let assignment = hungarian_solve(&cost);
        assert_eq!(assignment.len(), 2);
        let total: f64 = (0..2).map(|i| cost[i][assignment[i]]).sum();
        assert!((total - 2.0).abs() < 1e-10);
    }

    #[test]
    fn hungarian_with_infinity() {
        // Some assignments are impossible
        // [1, INF]
        // [INF, 2]
        let cost = vec![vec![1.0, f64::INFINITY], vec![f64::INFINITY, 2.0]];
        let assignment = hungarian_solve(&cost);
        assert_eq!(assignment[0], 0);
        assert_eq!(assignment[1], 1);
    }

    #[test]
    fn hungarian_4x4_known_optimum() {
        // Classic assignment problem
        // [9, 2, 7, 8]
        // [6, 4, 3, 7]
        // [5, 8, 1, 8]
        // [7, 6, 9, 4]
        // Optimal: 0→1 (2), 1→2 (3), 2→2→wait, need unique cols
        // Actually: 0→1(2), 1→0(6), 2→2(1), 3→3(4) = 13
        let cost = vec![
            vec![9.0, 2.0, 7.0, 8.0],
            vec![6.0, 4.0, 3.0, 7.0],
            vec![5.0, 8.0, 1.0, 8.0],
            vec![7.0, 6.0, 9.0, 4.0],
        ];
        let assignment = hungarian_solve(&cost);
        assert_eq!(assignment.len(), 4);
        // Verify all columns are unique
        let mut cols: Vec<usize> = assignment.clone();
        cols.sort();
        cols.dedup();
        assert_eq!(cols.len(), 4, "each row should map to a unique column");
        // Verify total cost is the known optimum (13)
        let total: f64 = (0..4).map(|i| cost[i][assignment[i]]).sum();
        assert!((total - 13.0).abs() < 1e-10, "total cost should be 13.0, got {total}");
    }

    #[test]
    fn hungarian_minimizes_total_cost() {
        // Property: total cost of assignment ≤ total cost of any permutation
        let cost = vec![
            vec![10.0, 5.0, 13.0],
            vec![3.0, 7.0, 11.0],
            vec![6.0, 9.0, 2.0],
        ];
        let assignment = hungarian_solve(&cost);
        let optimal: f64 = (0..3).map(|i| cost[i][assignment[i]]).sum();

        // Check against identity permutation
        let identity_total: f64 = (0..3).map(|i| cost[i][i]).sum();
        assert!(optimal <= identity_total + 1e-10,
            "optimal {optimal} should be <= identity {identity_total}");

        // Check against reverse permutation
        let reverse_total: f64 = cost[0][2] + cost[1][1] + cost[2][0];
        assert!(optimal <= reverse_total + 1e-10,
            "optimal {optimal} should be <= reverse {reverse_total}");
    }

    // ── build_player_info ───────────────────────────────────────────────

    #[test]
    fn build_player_info_extracts_names_and_clubs() {
        let schema = Arc::new(Schema::new(vec![
            Field::new("uid", DataType::Int64, false),
            Field::new("name", DataType::Utf8, false),
            Field::new("club", DataType::Utf8, false),
        ]));
        let batch = RecordBatch::try_new(
            schema,
            vec![
                Arc::new(Int64Array::from(vec![1, 2])),
                Arc::new(StringArray::from(vec!["Haaland", "Trubin"])),
                Arc::new(StringArray::from(vec!["Man City", "Inter"])),
            ],
        )
        .unwrap();

        let info = build_player_info(&batch);
        assert_eq!(info.len(), 2);
        assert_eq!(info[&1], ("Haaland".to_string(), "Man City".to_string()));
        assert_eq!(info[&2], ("Trubin".to_string(), "Inter".to_string()));
    }

    #[test]
    fn build_player_info_empty_batch() {
        let schema = Arc::new(Schema::new(vec![
            Field::new("uid", DataType::Int64, false),
            Field::new("name", DataType::Utf8, false),
            Field::new("club", DataType::Utf8, false),
        ]));
        let uid_arr = Int64Array::from(Vec::<i64>::new());
        let name_arr = StringArray::from(Vec::<&str>::new());
        let club_arr = StringArray::from(Vec::<&str>::new());
        let batch = RecordBatch::try_new(
            schema,
            vec![Arc::new(uid_arr), Arc::new(name_arr), Arc::new(club_arr)],
        )
        .unwrap();

        let info = build_player_info(&batch);
        assert!(info.is_empty());
    }

    // ── get_squad_uids ──────────────────────────────────────────────────

    #[test]
    fn get_squad_uids_filters_by_source() {
        let schema = Arc::new(Schema::new(vec![
            Field::new("uid", DataType::Int64, false),
            Field::new("source", DataType::Int8, false),
        ]));
        let batch = RecordBatch::try_new(
            schema,
            vec![
                Arc::new(Int64Array::from(vec![1, 2, 3])),
                Arc::new(Int8Array::from(vec![0, 1, 0])),
            ],
        )
        .unwrap();

        let uids = get_squad_uids(&batch);
        assert_eq!(uids, vec![2]);
    }

    #[test]
    fn get_squad_uids_multiple_squad_players() {
        let schema = Arc::new(Schema::new(vec![
            Field::new("uid", DataType::Int64, false),
            Field::new("source", DataType::Int8, false),
        ]));
        let batch = RecordBatch::try_new(
            schema,
            vec![
                Arc::new(Int64Array::from(vec![10, 20, 30, 40])),
                Arc::new(Int8Array::from(vec![1, 0, 1, 0])),
            ],
        )
        .unwrap();

        let uids = get_squad_uids(&batch);
        assert_eq!(uids, vec![10, 30]);
    }

    #[test]
    fn get_squad_uids_no_squad_players() {
        let schema = Arc::new(Schema::new(vec![
            Field::new("uid", DataType::Int64, false),
            Field::new("source", DataType::Int8, false),
        ]));
        let batch = RecordBatch::try_new(
            schema,
            vec![
                Arc::new(Int64Array::from(vec![1, 2])),
                Arc::new(Int8Array::from(vec![0, 0])),
            ],
        )
        .unwrap();

        let uids = get_squad_uids(&batch);
        assert!(uids.is_empty());
    }

    // ── optimize edge cases ─────────────────────────────────────────────

    #[test]
    fn optimize_empty_tactic_returns_zero() {
        ensure_league_init();

        let raw = make_minimal_raw_batch(&[]);
        let pct_all = raw.clone();
        let data = PrecomputedData {
            raw,
            percentiles_all: pct_all,
            percentiles_by_position: HashMap::new(),
            archetype_scores: HashMap::new(),
        };

        let tactic = Tactic {
            id: "t1".into(),
            name: "Empty".into(),
            nodes: vec![],
            created_at: "".into(),
            updated_at: "".into(),
        };

        let result = optimize(&data, &tactic, &[]);
        assert_eq!(result.total_score, 0.0);
        assert!(result.assignments.is_empty());
        assert!(result.unassigned_nodes.is_empty());
    }

    #[test]
    fn optimize_no_squad_players_returns_zero() {
        ensure_league_init();

        // All players are scouting (source=0), no squad
        let raw = make_minimal_raw_batch(&[]);
        let pct_all = raw.clone();
        let data = PrecomputedData {
            raw,
            percentiles_all: pct_all,
            percentiles_by_position: HashMap::new(),
            archetype_scores: HashMap::new(),
        };

        let tactic = Tactic {
            id: "t1".into(),
            name: "Test".into(),
            nodes: vec![FormationNode {
                id: "n1".into(),
                in_possession: PhaseData {
                    x: 50.0,
                    y: 10.0,
                    resolved_position: "ST".into(),
                    assigned_archetype: Some(ArchetypeRef {
                        name: "Centre Forward".into(),
                        phase: "In-Possession".into(),
                    }),
                },
                out_of_possession: PhaseData {
                    x: 50.0,
                    y: 10.0,
                    resolved_position: "ST".into(),
                    assigned_archetype: None,
                },
            }],
            created_at: "".into(),
            updated_at: "".into(),
        };

        let result = optimize(&data, &tactic, &[]);
        assert_eq!(result.total_score, 0.0);
        assert!(result.assignments.is_empty());
    }

    #[test]
    fn optimize_nodes_without_archetypes_are_unassigned() {
        ensure_league_init();

        let raw = make_minimal_raw_batch(&[]);
        let pct_all = raw.clone();
        let data = PrecomputedData {
            raw,
            percentiles_all: pct_all,
            percentiles_by_position: HashMap::new(),
            archetype_scores: HashMap::new(),
        };

        let tactic = Tactic {
            id: "t1".into(),
            name: "Test".into(),
            nodes: vec![FormationNode {
                id: "n1".into(),
                in_possession: PhaseData {
                    x: 50.0,
                    y: 10.0,
                    resolved_position: "ST".into(),
                    assigned_archetype: None,
                },
                out_of_possession: PhaseData {
                    x: 50.0,
                    y: 10.0,
                    resolved_position: "ST".into(),
                    assigned_archetype: None,
                },
            }],
            created_at: "".into(),
            updated_at: "".into(),
        };

        let result = optimize(&data, &tactic, &[]);
        assert_eq!(result.unassigned_nodes, vec!["n1"]);
        assert!(result.assignments.is_empty());
    }

    // ── Helpers ─────────────────────────────────────────────────────────

    fn make_minimal_raw_batch(squad_uids: &[i64]) -> RecordBatch {
        let n = squad_uids.len().max(1);
        let schema = Arc::new(Schema::new(vec![
            Field::new("uid", DataType::Int64, false),
            Field::new("name", DataType::Utf8, false),
            Field::new("club", DataType::Utf8, false),
            Field::new("division", DataType::Utf8, false),
            Field::new("source", DataType::Int8, false),
        ]));

        let uids: Vec<i64> = if squad_uids.is_empty() {
            vec![0; n]
        } else {
            squad_uids.to_vec()
        };
        let names = vec![""; n];
        let clubs = vec![""; n];
        let divisions = vec![""; n];
        let sources = vec![0i8; n];

        RecordBatch::try_new(
            schema,
            vec![
                Arc::new(Int64Array::from(uids)),
                Arc::new(StringArray::from(names)),
                Arc::new(StringArray::from(clubs)),
                Arc::new(StringArray::from(divisions)),
                Arc::new(Int8Array::from(sources)),
            ],
        )
        .unwrap()
    }
}
