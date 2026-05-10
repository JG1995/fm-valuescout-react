export interface ImportResponse {
  player_count: number;
}

export interface ArchetypeMetric {
  metric_name: string;
  weight: number;
}

export interface Archetype {
  is_custom: boolean;
  metrics: ArchetypeMetric[];
  name: string;
  phase: string;
  position_group: string;
  positions: string[];
}

export interface CustomMetric {
  description?: string | null;
  formula: string;
  name: string;
}

export interface PlayerRow {
  age: number;
  appearances_start: number;
  appearances_sub: number;
  club: string;
  division: string;
  league_multiplier: number;
  name: string;
  nation: string;
  positions: string;
  quality_score: number;
  second_nation: string;
  transfer_value: number | bigint | null;
  uid: number;
  value_score: number;
  [metric: string]: unknown;
}
