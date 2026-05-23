import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  Archetype,
  CustomMetric,
  DataStatus,
  ImportResponse,
  OptimizedLineup,
  PlayerProfile,
  RecruitmentGap,
  SavedLineup,
  SquadConfig,
  Tactic,
  TacticalFitData,
  UpdateInfo,
} from "./types";

export function importCsv(
  path: string,
  sourceType: "scouting" | "squad"
): Promise<ImportResponse> {
  return invoke<ImportResponse>("import_csv", { path, sourceType });
}

export function getDataStatus(): Promise<DataStatus> {
  return invoke<DataStatus>("get_data_status");
}

export function getRoleScores(params: {
  positions: string[];
  archetype: string;
  phase: string;
  comparisonPool: string;
  displayColumns?: string[];
}): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>("get_role_scores", {
    positions: params.positions,
    archetype: params.archetype,
    phase: params.phase,
    comparisonPool: params.comparisonPool,
    displayColumns: params.displayColumns ?? null,
  });
}

export function getDualRoleScores(params: {
  positions: string[];
  comparisonPool: string;
  requireAllPositions: boolean;
  ipArchetype?: string;
  ipPhase?: string;
  opArchetype?: string;
  opPhase?: string;
  displayColumns?: string[];
}): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>("get_dual_role_scores", {
    positions: params.positions,
    comparisonPool: params.comparisonPool,
    requireAllPositions: params.requireAllPositions,
    ipArchetype: params.ipArchetype ?? null,
    ipPhase: params.ipPhase ?? null,
    opArchetype: params.opArchetype ?? null,
    opPhase: params.opPhase ?? null,
    displayColumns: params.displayColumns ?? null,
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
  phase: string
): Promise<void> {
  return invoke("delete_archetype", {
    name,
    phase,
  });
}

export function deleteArchetype(name: string, phase: string): Promise<void> {
  return invoke("delete_archetype", {
    name,
    phase,
  });
}

export function restorePresetArchetypes(): Promise<Archetype[]> {
  return invoke<Archetype[]>("restore_preset_archetypes");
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

export function onRecomputeProgress(
  callback: (progress: number) => void
): Promise<UnlistenFn> {
  return listen<number>("recompute-progress", (event) => {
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

export function restorePresetMetrics(): Promise<CustomMetric[]> {
  return invoke<CustomMetric[]>("restore_preset_metrics");
}

export function getPlayerProfile(uid: number): Promise<PlayerProfile> {
  return invoke<PlayerProfile>("get_player_profile", { uid });
}

export function getSquadConfig(): Promise<SquadConfig> {
  return invoke<SquadConfig>("get_squad_config");
}

export function setSquadTactic(tacticId: string | null): Promise<SquadConfig> {
  return invoke<SquadConfig>("set_squad_tactic", { tacticId });
}

export function optimizeLineup(tacticId: string): Promise<OptimizedLineup> {
  return invoke<OptimizedLineup>("optimize_lineup", { tacticId });
}

export function getTactics(): Promise<Tactic[]> {
  return invoke<Tactic[]>("get_tactics");
}

export function saveTactic(tactic: Tactic): Promise<Tactic> {
  return invoke<Tactic>("save_tactic", { tactic });
}

export function deleteTactic(id: string): Promise<void> {
  return invoke("delete_tactic", { id });
}

export function resolvePitchPosition(x: number, y: number): Promise<string> {
  return invoke<string>("resolve_pitch_position_cmd", { x, y });
}

export function getArchetypesForPosition(
  position: string
): Promise<Archetype[]> {
  return invoke<Archetype[]>("get_archetypes_for_position", { position });
}

export function saveStartingXi(lineup: SavedLineup): Promise<void> {
  return invoke("save_starting_xi", { lineup });
}

export function loadStartingXi(tacticId: string): Promise<SavedLineup | null> {
  return invoke<SavedLineup | null>("load_starting_xi", { tacticId });
}

export function deleteStartingXi(tacticId: string): Promise<void> {
  return invoke("delete_starting_xi", { tacticId });
}

export function getRecruitmentGaps(
  tacticId: string
): Promise<RecruitmentGap[]> {
  return invoke<RecruitmentGap[]>("get_recruitment_gaps", { tacticId });
}

export function getPlayerTacticalFit(uid: number): Promise<TacticalFitData> {
  return invoke<TacticalFitData>("get_player_tactical_fit", { uid });
}

export function recomputeDerived(): Promise<{ player_count: number }> {
  return invoke<{ player_count: number }>("recompute_derived");
}

export function checkForUpdates(): Promise<UpdateInfo | null> {
  return invoke<UpdateInfo | null>("check_for_updates");
}
