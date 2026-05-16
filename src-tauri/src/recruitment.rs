use arrow::array::{Array, Int64Array, Int8Array, StringArray};
use arrow::record_batch::RecordBatch;
use serde::Serialize;
use std::collections::HashMap;

use crate::archetype_loader::{Archetype, MetricWeight};
use crate::custom_metrics::CustomMetric;
use crate::lineup_data::{PlayerPick, SavedLineup};
use crate::percentile::{compute_percentiles, DEFAULT_INVERT_COLUMNS};
use crate::scoring::{compute_quality_score, compute_value_score};
use crate::state::PrecomputedData;
use crate::tactics::Tactic;

#[derive(Debug, Clone, Serialize)]
pub struct RecGapPlayer {
    pub uid: i64,
    pub name: String,
    pub club: String,
    pub age: i32,
    pub quality_score: f64,
    pub value_score: f64,
    pub transfer_value: Option<i64>,
    pub source: i8,
}

#[derive(Debug, Clone, Serialize)]
pub struct RecruitmentGap {
    pub position: String,
    pub priority: String,
    pub priority_class: String,
    pub gap: f64,
    pub squad_player: Option<PlayerPick>,
    pub squad_quality: f64,
    pub top_option: RecGapPlayer,
    pub value_option: Option<RecGapPlayer>,
}

#[derive(Debug, Clone)]
pub struct CacheKey {
    pub tactic_updated_at: String,
    pub lineup_updated_at: Option<String>,
    pub import_generation: u64,
}

#[derive(Debug, Clone)]
pub struct CachedGaps {
    pub key: CacheKey,
    pub gaps: Vec<RecruitmentGap>,
}

struct PositionArch {
    ip_metrics: Option<Vec<MetricWeight>>,
    ip_position: String,
    op_metrics: Option<Vec<MetricWeight>>,
    op_position: String,
}

fn build_position_archetypes(tactic: &Tactic, archetypes: &[Archetype]) -> Vec<PositionArch> {
    let mut seen = HashMap::new();
    for node in &tactic.nodes {
        let pos = &node.in_possession.resolved_position;
        if seen.contains_key(pos) {
            continue;
        }
        let ip = &node.in_possession.assigned_archetype;
        let op = &node.out_of_possession.assigned_archetype;
        if ip.is_none() && op.is_none() {
            continue;
        }
        let ip_metrics = ip.as_ref().and_then(|r| {
            archetypes
                .iter()
                .find(|a| a.name == r.name && (a.phase == r.phase || a.phase == "Both"))
                .map(|a| a.metrics.clone())
        });
        let op_metrics = op.as_ref().and_then(|r| {
            archetypes
                .iter()
                .find(|a| a.name == r.name && (a.phase == r.phase || a.phase == "Both"))
                .map(|a| a.metrics.clone())
        });
        seen.insert(
            pos.clone(),
            PositionArch {
                ip_metrics,
                ip_position: node.in_possession.resolved_position.clone(),
                op_metrics,
                op_position: node.out_of_possession.resolved_position.clone(),
            },
        );
    }
    seen.into_values().collect()
}

struct RowScore {
    uid: i64,
    blended_quality: f64,
    value_score: f64,
    age: i32,
    name: String,
    club: String,
    transfer_value: Option<i64>,
    source: i8,
}

const GAP_TIERS: [(f64, &str, &str); 3] = [
    (20.0, "Critical Need", "bg-[#93000a]/20 text-[#ffb4ab]"),
    (10.0, "High Priority", "bg-[#454a49]/40 text-[#FFD700]"),
    (0.1, "Recommended", "bg-[#454a49]/40 text-[#c3c7c6]"),
];

fn classify_gap(gap: f64) -> (&'static str, &'static str) {
    for &(min, label, class) in &GAP_TIERS {
        if gap >= min {
            return (label, class);
        }
    }
    ("Recommended", "bg-[#454a49]/40 text-[#c3c7c6]")
}

fn read_i64_at(batch: &RecordBatch, col_name: &str, row: usize) -> i64 {
    let idx = batch.schema().index_of(col_name).unwrap();
    let col = batch.column(idx);
    if col.is_null(row) {
        return 0;
    }
    col.as_any()
        .downcast_ref::<Int64Array>()
        .map(|a| a.value(row))
        .unwrap_or(0)
}

fn read_str_at<'a>(batch: &'a RecordBatch, col_name: &str, row: usize) -> &'a str {
    let idx = batch.schema().index_of(col_name).unwrap();
    let col = batch.column(idx);
    if col.is_null(row) {
        return "";
    }
    col.as_any()
        .downcast_ref::<StringArray>()
        .map(|a| a.value(row))
        .unwrap_or("")
}

fn read_i32_at(batch: &RecordBatch, col_name: &str, row: usize) -> i32 {
    let idx = batch.schema().index_of(col_name).unwrap();
    let col = batch.column(idx);
    if col.is_null(row) {
        return 0;
    }
    col.as_any()
        .downcast_ref::<arrow::array::Int32Array>()
        .map(|a| a.value(row))
        .unwrap_or(0)
}

fn read_i8_at(batch: &RecordBatch, col_name: &str, row: usize) -> i8 {
    let idx = batch.schema().index_of(col_name).unwrap();
    let col = batch.column(idx);
    if col.is_null(row) {
        return 0;
    }
    col.as_any()
        .downcast_ref::<Int8Array>()
        .map(|a| a.value(row))
        .unwrap_or(0)
}

fn read_opt_i64_at(batch: &RecordBatch, col_name: &str, row: usize) -> Option<i64> {
    let idx = batch.schema().index_of(col_name).unwrap();
    let col = batch.column(idx);
    if col.is_null(row) {
        return None;
    }
    col.as_any()
        .downcast_ref::<Int64Array>()
        .map(|a| Some(a.value(row)))
        .unwrap_or(None)
}

fn build_uid_map(batch: &RecordBatch) -> HashMap<i64, usize> {
    let uid_idx = batch.schema().index_of("uid").unwrap();
    let uid_arr = batch
        .column(uid_idx)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    let mut map = HashMap::with_capacity(batch.num_rows());
    for i in 0..batch.num_rows() {
        map.insert(uid_arr.value(i), i);
    }
    map
}

fn resolve_position_percentiles(
    data: &PrecomputedData,
    custom_metrics: &[CustomMetric],
    filtered: &RecordBatch,
    positions: &[String],
) -> RecordBatch {
    if positions.len() == 1 {
        let pos = &positions[0];
        if let Some(pct) = data.percentiles_by_position.get(pos) {
            if let Ok(enriched) = crate::custom_metrics::compute_derived_metrics(pct, custom_metrics) {
                return enriched;
            }
        }
    }
    let computed = compute_percentiles(filtered, filtered, DEFAULT_INVERT_COLUMNS);
    match crate::custom_metrics::compute_derived_metrics(&computed, custom_metrics) {
        Ok(enriched) => enriched,
        Err(_) => computed,
    }
}

fn compute_cost_pct_array(batch: &RecordBatch) -> Vec<f64> {
    let num_rows = batch.num_rows();
    let col_idx = batch
        .schema()
        .index_of("transfer_value")
        .expect("transfer_value column required");
    let col = batch.column(col_idx);

    let mut pool: Vec<f64> = Vec::with_capacity(num_rows);
    for i in 0..num_rows {
        if col.is_null(i) {
            pool.push(0.0);
        } else if let Some(arr) = col.as_any().downcast_ref::<Int64Array>() {
            pool.push(arr.value(i) as f64);
        } else {
            pool.push(0.0);
        }
    }
    pool.sort_unstable_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));

    let mut result = Vec::with_capacity(num_rows);
    for i in 0..num_rows {
        let val = if col.is_null(i) {
            0.0
        } else if let Some(arr) = col.as_any().downcast_ref::<Int64Array>() {
            arr.value(i) as f64
        } else {
            0.0
        };
        result.push(crate::percentile::percentile_rank(&pool, val));
    }
    result
}

pub fn compute_recruitment_gaps(
    data: &PrecomputedData,
    tactic: &Tactic,
    archetypes: &[Archetype],
    custom_metrics: &[CustomMetric],
    lineup: Option<&SavedLineup>,
) -> Vec<RecruitmentGap> {
    let position_archs = build_position_archetypes(tactic, archetypes);
    if position_archs.is_empty() {
        return Vec::new();
    }

    let raw = &data.raw;

    let mut gaps: Vec<RecruitmentGap> = Vec::new();

    for pa in &position_archs {
        let positions: Vec<String> = {
            let mut ps = vec![pa.ip_position.clone()];
            if !pa.op_position.is_empty() && pa.op_position != pa.ip_position {
                ps.push(pa.op_position.clone());
            }
            ps
        };

        let filtered = crate::percentile::filter_by_all_positions(raw, &positions);

        let percentiles = resolve_position_percentiles(data, custom_metrics, &filtered, &positions);
        let pct_uid_map = build_uid_map(&percentiles);

        let cost_pcts = compute_cost_pct_array(&filtered);

        let mut row_scores: Vec<RowScore> = Vec::with_capacity(filtered.num_rows());

        for f_row in 0..filtered.num_rows() {
            let uid = read_i64_at(&filtered, "uid", f_row);

            let &p_row = match pct_uid_map.get(&uid) {
                Some(r) => r,
                None => continue,
            };

            let ip_qual = match &pa.ip_metrics {
                Some(m) => compute_quality_score(m, &percentiles, p_row),
                None => 0.0,
            };
            let op_qual = match &pa.op_metrics {
                Some(m) => compute_quality_score(m, &percentiles, p_row),
                None => 0.0,
            };

            let div_str = read_str_at(&filtered, "division", f_row);
            let league_mult = crate::league_strength::multiplier(div_str);
            let ip_adj = ip_qual * league_mult;
            let op_adj = op_qual * league_mult;

            let total_w = if pa.ip_metrics.is_some() && pa.op_metrics.is_some() {
                2.0
            } else {
                1.0
            };
            let blended = (ip_adj + op_adj) / total_w;
            let value = compute_value_score(blended, cost_pcts[f_row]);

            row_scores.push(RowScore {
                uid,
                blended_quality: blended,
                value_score: value,
                age: read_i32_at(&filtered, "age", f_row),
                name: read_str_at(&filtered, "name", f_row).to_string(),
                club: read_str_at(&filtered, "club", f_row).to_string(),
                transfer_value: read_opt_i64_at(&filtered, "transfer_value", f_row),
                source: read_i8_at(&filtered, "source", f_row),
            });
        }

        let squad_quality = lineup
            .and_then(|l| {
                l.nodes.iter().find(|n| n.position == pa.ip_position).and_then(|n| {
                    n.first.as_ref().map(|p| p.quality_score)
                })
            })
            .unwrap_or(0.0);

        let squad_player: Option<PlayerPick> = lineup.and_then(|l| {
            l.nodes
                .iter()
                .find(|n| n.position == pa.ip_position)
                .and_then(|n| n.first.clone())
        });

        let market: Vec<&RowScore> = row_scores.iter().filter(|r| r.source == 0).collect();
        if market.is_empty() {
            continue;
        }

        let mut sorted = market.clone();
        sorted.sort_by(|a, b| b.blended_quality.partial_cmp(&a.blended_quality).unwrap_or(std::cmp::Ordering::Equal));

        let top = sorted[0];
        let gap = top.blended_quality - squad_quality;
        if gap <= 0.0 {
            continue;
        }

        let (priority, priority_class) = classify_gap(gap);

        let value_option = sorted.iter().skip(1).find(|r| {
            r.blended_quality > squad_quality
                && r.uid != top.uid
                && !(top.transfer_value.unwrap_or(0) > 0 && r.transfer_value.unwrap_or(0) >= top.transfer_value.unwrap_or(0))
                && r.value_score > 0.0
        });

        gaps.push(RecruitmentGap {
            position: pa.ip_position.clone(),
            priority: priority.to_string(),
            priority_class: priority_class.to_string(),
            gap,
            squad_player,
            squad_quality,
            top_option: RecGapPlayer {
                uid: top.uid,
                name: top.name.clone(),
                club: top.club.clone(),
                age: top.age,
                quality_score: top.blended_quality,
                value_score: top.value_score,
                transfer_value: top.transfer_value,
                source: top.source,
            },
            value_option: value_option.map(|v| RecGapPlayer {
                uid: v.uid,
                name: v.name.clone(),
                club: v.club.clone(),
                age: v.age,
                quality_score: v.blended_quality,
                value_score: v.value_score,
                transfer_value: v.transfer_value,
                source: v.source,
            }),
        });
    }

    gaps.sort_by(|a, b| b.gap.partial_cmp(&a.gap).unwrap_or(std::cmp::Ordering::Equal));
    gaps
}
