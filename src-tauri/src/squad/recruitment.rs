use arrow::array::Array;
use arrow::record_batch::RecordBatch;
use serde::Serialize;
use std::collections::HashMap;

use crate::archetype::model::{Archetype, MetricWeight};
use crate::metric::model::CustomMetric;
use crate::squad::lineup::{PlayerPick, SavedLineup};
use crate::analysis::percentile::{compute_percentiles, DEFAULT_INVERT_COLUMNS};
use crate::analysis::scoring::{compute_quality_score, compute_value_score};
use crate::state::PrecomputedData;
use crate::squad::tactic::Tactic;
use crate::data::arrow as ah;

#[derive(Debug, Clone, Serialize)]
pub struct RecGapPlayer {
    pub uid: i64,
    pub name: String,
    pub club: String,
    pub age: i32,
    pub quality_score: f64,
    pub value_score: f64,
    pub transfer_value: Option<i64>,
    pub asking_price: Option<i64>,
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
    asking_price: Option<i64>,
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
    ah::read_i64_by_name(batch, col_name, row).unwrap_or(0)
}

fn read_str_at<'a>(batch: &'a RecordBatch, col_name: &str, row: usize) -> &'a str {
    let idx = match batch.schema().index_of(col_name) {
        Ok(i) => i,
        Err(_) => return "",
    };
    ah::read_str_at(batch, idx, row)
}

fn read_i32_at(batch: &RecordBatch, col_name: &str, row: usize) -> i32 {
    ah::read_i32_by_name(batch, col_name, row).unwrap_or(0)
}

fn read_i8_at(batch: &RecordBatch, col_name: &str, row: usize) -> i8 {
    ah::read_i8_by_name(batch, col_name, row).unwrap_or(0)
}

fn read_opt_i64_at(batch: &RecordBatch, col_name: &str, row: usize) -> Option<i64> {
    let idx = match batch.schema().index_of(col_name) {
        Ok(i) => i,
        Err(_) => return None,
    };
    ah::read_opt_i64_at(batch, idx, row)
}

fn build_uid_map(batch: &RecordBatch) -> HashMap<i64, usize> {
    ah::build_uid_map(batch)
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
            if let Ok(enriched) = crate::metric::model::compute_derived_metrics(pct, custom_metrics) {
                return enriched;
            }
        }
    }
    let computed = compute_percentiles(filtered, filtered, DEFAULT_INVERT_COLUMNS);
    match crate::metric::model::compute_derived_metrics(&computed, custom_metrics) {
        Ok(enriched) => enriched,
        Err(_) => computed,
    }
}

fn compute_cost_pct_array(batch: &RecordBatch) -> Vec<f64> {
    let pcts = crate::analysis::scoring::compute_cost_pct_array(batch);
    (0..batch.num_rows())
        .map(|i| {
            if pcts.is_null(i) { 0.0 } else { pcts.value(i) }
        })
        .collect()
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

        let filtered = crate::analysis::percentile::filter_by_all_positions(raw, &positions);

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
            let league_mult = crate::analysis::league::multiplier(div_str);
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
                asking_price: read_opt_i64_at(&filtered, "asking_price", f_row),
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
                asking_price: top.asking_price,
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
                asking_price: v.asking_price,
                source: v.source,
            }),
        });
    }

    gaps.sort_by(|a, b| b.gap.partial_cmp(&a.gap).unwrap_or(std::cmp::Ordering::Equal));
    gaps
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::archetype::model::{Archetype, ArchetypeProvenance, MetricWeight};
    use crate::squad::tactic::{ArchetypeRef, FormationNode, PhaseData, Tactic};

    // ── classify_gap ────────────────────────────────────────────────────

    #[test]
    fn classify_gap_critical() {
        let (label, class) = classify_gap(25.0);
        assert_eq!(label, "Critical Need");
        assert!(class.contains("93000a"), "critical class should contain dark red: {class}");
    }

    #[test]
    fn classify_gap_critical_boundary() {
        let (label, _) = classify_gap(20.0);
        assert_eq!(label, "Critical Need");
    }

    #[test]
    fn classify_gap_high_priority() {
        let (label, class) = classify_gap(15.0);
        assert_eq!(label, "High Priority");
        assert!(class.contains("FFD700"), "high priority class should contain gold: {class}");
    }

    #[test]
    fn classify_gap_high_boundary() {
        let (label, _) = classify_gap(10.0);
        assert_eq!(label, "High Priority");
    }

    #[test]
    fn classify_gap_recommended() {
        let (label, _) = classify_gap(5.0);
        assert_eq!(label, "Recommended");
    }

    #[test]
    fn classify_gap_recommended_boundary() {
        let (label, _) = classify_gap(0.1);
        assert_eq!(label, "Recommended");
    }

    #[test]
    fn classify_gap_very_small() {
        let (label, _) = classify_gap(0.05);
        assert_eq!(label, "Recommended");
    }

    #[test]
    fn classify_gap_zero() {
        let (label, _) = classify_gap(0.0);
        assert_eq!(label, "Recommended");
    }

    #[test]
    fn classify_gap_negative() {
        let (label, _) = classify_gap(-5.0);
        assert_eq!(label, "Recommended");
    }

    // ── build_position_archetypes ────────────────────────────────────────

    #[test]
    fn build_position_archetypes_empty_tactic() {
        let tactic = Tactic {
            id: "t1".into(),
            name: "Empty".into(),
            nodes: vec![],
            created_at: "".into(),
            updated_at: "".into(),
        };
        let archetypes: Vec<Archetype> = vec![];
        let result = build_position_archetypes(&tactic, &archetypes);
        assert!(result.is_empty());
    }

    #[test]
    fn build_position_archetypes_no_assigned_archetypes() {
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
        let result = build_position_archetypes(&tactic, &[]);
        assert!(result.is_empty(), "nodes with no archetypes should be skipped");
    }

    #[test]
    fn build_position_archetypes_deduplicates_positions() {
        let arch = Archetype {
            name: "Striker".into(),
            phase: "In-Possession".into(),
            positions: vec!["ST".into()],
            tags: vec![],
            metrics: vec![MetricWeight { metric_name: "goals_per_90".into(), weight: 1.0 }],
            provenance: ArchetypeProvenance::Builtin,
            source: None,
        };

        let tactic = Tactic {
            id: "t1".into(),
            name: "Test".into(),
            nodes: vec![
                FormationNode {
                    id: "n1".into(),
                    in_possession: PhaseData {
                        x: 50.0,
                        y: 10.0,
                        resolved_position: "ST".into(),
                        assigned_archetype: Some(ArchetypeRef {
                            name: "Striker".into(),
                            phase: "In-Possession".into(),
                        }),
                    },
                    out_of_possession: PhaseData {
                        x: 50.0,
                        y: 60.0,
                        resolved_position: "ST".into(),
                        assigned_archetype: None,
                    },
                },
                FormationNode {
                    id: "n2".into(),
                    in_possession: PhaseData {
                        x: 50.0,
                        y: 10.0,
                        resolved_position: "ST".into(),
                        assigned_archetype: Some(ArchetypeRef {
                            name: "Striker".into(),
                            phase: "In-Possession".into(),
                        }),
                    },
                    out_of_possession: PhaseData {
                        x: 50.0,
                        y: 60.0,
                        resolved_position: "ST".into(),
                        assigned_archetype: None,
                    },
                },
            ],
            created_at: "".into(),
            updated_at: "".into(),
        };

        let result = build_position_archetypes(&tactic, &[arch]);
        assert_eq!(result.len(), 1, "duplicate positions should be deduplicated");
        assert_eq!(result[0].ip_position, "ST");
    }

    #[test]
    fn build_position_archetypes_resolves_metrics() {
        let arch = Archetype {
            name: "Playmaker".into(),
            phase: "In-Possession".into(),
            positions: vec!["M_C".into()],
            tags: vec![],
            metrics: vec![
                MetricWeight { metric_name: "passes_per_90".into(), weight: 0.6 },
                MetricWeight { metric_name: "key_passes_per_90".into(), weight: 0.4 },
            ],
            provenance: ArchetypeProvenance::Builtin,
            source: None,
        };

        let tactic = Tactic {
            id: "t1".into(),
            name: "Test".into(),
            nodes: vec![FormationNode {
                id: "n1".into(),
                in_possession: PhaseData {
                    x: 50.0,
                    y: 45.0,
                    resolved_position: "M_C".into(),
                    assigned_archetype: Some(ArchetypeRef {
                        name: "Playmaker".into(),
                        phase: "In-Possession".into(),
                    }),
                },
                out_of_possession: PhaseData {
                    x: 50.0,
                    y: 55.0,
                    resolved_position: "DM".into(),
                    assigned_archetype: None,
                },
            }],
            created_at: "".into(),
            updated_at: "".into(),
        };

        let result = build_position_archetypes(&tactic, &[arch.clone()]);
        assert_eq!(result.len(), 1);
        assert_eq!(result[0].ip_position, "M_C");
        assert!(result[0].ip_metrics.is_some());
        let metrics = result[0].ip_metrics.as_ref().unwrap();
        assert_eq!(metrics.len(), 2);
        assert_eq!(metrics[0].metric_name, "passes_per_90");
        assert!((metrics[0].weight - 0.6).abs() < f64::EPSILON);
    }

    // ── GAP_TIERS constants ─────────────────────────────────────────────

    #[test]
    fn gap_tiers_are_ordered_descending() {
        // Verify the tiers are in descending order
        assert!(GAP_TIERS[0].0 > GAP_TIERS[1].0, "Critical threshold should be > High");
        assert!(GAP_TIERS[1].0 > GAP_TIERS[2].0, "High threshold should be > Recommended");
    }

    #[test]
    fn gap_tiers_has_three_entries() {
        assert_eq!(GAP_TIERS.len(), 3);
    }
}
