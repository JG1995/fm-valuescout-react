export interface DataStatus {
  has_scouting: boolean;
  has_squad: boolean;
  scouting_count: number;
  squad_avg_age: number | null;
  squad_count: number;
}

export interface ImportResponse {
  player_count: number;
}

export type ArchetypeProvenance = "builtin" | "preset" | "user";

export type MetricProvenance = "preset" | "user";

export interface ArchetypeMetric {
  metric_name: string;
  weight: number;
}

export interface Archetype {
  metrics: ArchetypeMetric[];
  name: string;
  phase: string;
  positions: string[];
  provenance: ArchetypeProvenance;
  source?: string | null;
}

export interface CustomMetric {
  description?: string | null;
  formula: string;
  name: string;
  provenance?: MetricProvenance;
  source?: string | null;
}

export interface PlayerProfile {
  age: number;
  appearances_start: number;
  appearances_sub: number;
  archetype_scores: ArchetypeScore[];
  asking_price: number | null;
  average_rating: number;
  club: string;
  contract_expiry: string | null;
  current_ability: number | null;
  division: string;
  height: number;
  league_multiplier: number;
  left_foot: string;
  minutes: number;
  name: string;
  nation: string;
  percentiles_all: Record<string, number>;
  percentiles_by_position: Record<string, Record<string, number>>;
  positions: string;
  positions_list: string[];
  potential_ability: number | null;
  raw_metrics: Record<string, number>;
  right_foot: string;
  second_nation: string | null;
  source: number;
  transfer_value: number | null;
  uid: number;
  wage: number | null;
}

export interface ArchetypeScore {
  name: string;
  phase: string;
  quality_score: number;
  value_score: number;
}

export interface PlayerRow {
  age: number;
  appearances_start: number;
  appearances_sub: number;
  asking_price: number | bigint | null;
  club: string;
  division: string;
  league_multiplier: number;
  name: string;
  nation: string;
  positions: string;
  quality_score: number;
  second_nation: string;
  source: number;
  transfer_value: number | bigint | null;
  uid: number;
  value_score: number;
  [metric: string]: unknown;
}

export interface ArchetypeRef {
  name: string;
  phase: string;
}

export interface PhaseData {
  assigned_archetype: ArchetypeRef | null;
  resolved_position: string;
  x: number;
  y: number;
}

export interface FormationNode {
  id: string;
  in_possession: PhaseData;
  out_of_possession: PhaseData;
}

export interface Tactic {
  created_at: string;
  id: string;
  name: string;
  nodes: FormationNode[];
  updated_at: string;
}

export interface SquadConfig {
  selected_tactic_id: string | null;
}

export interface PlayerPick {
  club: string;
  name: string;
  quality_score: number;
  uid: number;
}

export interface NodePicks {
  first: PlayerPick | null;
  fourth: PlayerPick | null;
  node_id: string;
  position: string;
  second: PlayerPick | null;
  third: PlayerPick | null;
}

export interface SavedLineup {
  nodes: NodePicks[];
  tactic_id: string;
  tactic_name: string;
  updated_at: string;
}

export interface LineupAssignment {
  archetype_ip: string;
  archetype_op: string;
  ip_quality: number;
  node_id: string;
  op_quality: number;
  player_club: string;
  player_name: string;
  player_uid: number;
  position_ip: string;
  position_op: string;
  quality_score: number;
}

export interface OptimizedLineup {
  assignments: LineupAssignment[];
  tactic_name: string;
  total_score: number;
  unassigned_nodes: string[];
}

export interface RecGapPlayer {
  age: number;
  asking_price: number | null;
  club: string;
  name: string;
  quality_score: number;
  source: number;
  transfer_value: number | null;
  uid: number;
  value_score: number;
}

export interface RecruitmentGap {
  gap: number;
  position: string;
  priority: string;
  priority_class: string;
  squad_player: PlayerPick | null;
  squad_quality: number;
  top_option: RecGapPlayer;
  value_option: RecGapPlayer | null;
}

export interface TacticalFitResult {
  ip_archetype_name: string | null;
  op_archetype_name: string | null;
  op_position: string;
  position: string;
  quality_score: number;
}

export interface TacticalFitData {
  fit: TacticalFitResult | null;
  reason: string | null;
}

export interface UpdateInfo {
  changelog: string;
  download_url: string;
  version: string;
}
