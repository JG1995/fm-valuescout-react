import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { Archetype, ImportResponse } from "./types";

export function importCsv(path: string): Promise<ImportResponse> {
  return invoke<ImportResponse>("import_csv", { path });
}

export function getRoleScores(params: {
  position: string;
  archetype: string;
  phase: string;
  positionGroup: string;
  comparisonPool: string;
}): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>("get_role_scores", {
    position: params.position,
    archetype: params.archetype,
    phase: params.phase,
    position_group: params.positionGroup,
    comparison_pool: params.comparisonPool,
  });
}

export function getArchetypes(): Promise<Archetype[]> {
  return invoke<Archetype[]>("get_archetypes");
}

export function onImportProgress(
  callback: (progress: number) => void
): Promise<UnlistenFn> {
  return listen<number>("import-progress", (event) => {
    callback(event.payload);
  });
}
