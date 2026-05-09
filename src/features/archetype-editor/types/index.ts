export type BuilderPhase = "In-Possession" | "Out-of-Possession";

export interface BuilderFormData {
  metrics: { metric_name: string; weight: number }[];
  name: string;
  phase: BuilderPhase | "";
  positionGroup: string;
}
