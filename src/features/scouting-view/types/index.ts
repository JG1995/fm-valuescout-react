import type { Archetype } from "@/lib/types";

export type ScoutingStatus =
  | "loading"
  | "ready"
  | "no-data"
  | "results"
  | "error";

export interface ArchetypeOption {
  label: string;
  metrics: Archetype["metrics"];
  name: Archetype["name"];
  phase: Archetype["phase"];
  position_group: Archetype["position_group"];
  positions: Archetype["positions"];
}
