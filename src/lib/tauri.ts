import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { Archetype, CustomMetric, ImportResponse } from "./types";

export function importCsv(path: string): Promise<ImportResponse> {
  return invoke<ImportResponse>("import_csv", { path });
}

export function getRoleScores(params: {
  positions: string[];
  archetype: string;
  phase: string;
  positionGroup: string;
  comparisonPool: string;
}): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>("get_role_scores", {
    positions: params.positions,
    archetype: params.archetype,
    phase: params.phase,
    positionGroup: params.positionGroup,
    comparisonPool: params.comparisonPool,
  });
}

export function getDualRoleScores(params: {
  positions: string[];
  comparisonPool: string;
  ipArchetype?: string;
  ipPhase?: string;
  ipPositionGroup?: string;
  opArchetype?: string;
  opPhase?: string;
  opPositionGroup?: string;
}): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>("get_dual_role_scores", {
    positions: params.positions,
    comparisonPool: params.comparisonPool,
    ipArchetype: params.ipArchetype ?? null,
    ipPhase: params.ipPhase ?? null,
    ipPositionGroup: params.ipPositionGroup ?? null,
    opArchetype: params.opArchetype ?? null,
    opPhase: params.opPhase ?? null,
    opPositionGroup: params.opPositionGroup ?? null,
  });
}

export function getArchetypes(): Promise<Archetype[]> {
  return invoke<Archetype[]>("get_archetypes");
}

export function saveCustomArchetype(archetype: Archetype): Promise<void> {
  return invoke("save_custom_archetype", { archetype });
}

export function deleteCustomArchetype(
  name: string,
  phase: string,
  positionGroup: string
): Promise<void> {
  return invoke("delete_custom_archetype", {
    name,
    phase,
    positionGroup,
  });
}

export function getAvailableMetrics(): Promise<string[]> {
  return invoke<string[]>("get_available_metrics");
}

export function onImportProgress(
  callback: (progress: number) => void
): Promise<UnlistenFn> {
  return listen<number>("import-progress", (event) => {
    callback(event.payload);
  });
}

export function getCustomMetrics(): Promise<CustomMetric[]> {
  return invoke<CustomMetric[]>("get_custom_metrics");
}

export function saveCustomMetric(metric: CustomMetric): Promise<void> {
  return invoke("save_custom_metric", { metric });
}

export function deleteCustomMetric(name: string): Promise<void> {
  return invoke("delete_custom_metric", { name });
}
