import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { Archetype, ImportResponse } from "./types";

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
