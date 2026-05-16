import type { SortingState } from "@tanstack/react-table";

export interface LastScoutingState {
  comparisonPool: "position" | "all";
  displayColumns: string[] | null;
  ipPositions: string[];
  oopPositions: string[];
  positionMatchMode: "any" | "all";
  selectedIPName: string | null;
  selectedIPPhase: string | null;
  selectedOPName: string | null;
  selectedOPPhase: string | null;
  sorting: SortingState;
  weight: number;
}

const STORAGE_KEY = "fm-valuescout-scouting-last-state";

export function loadLastState(): LastScoutingState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveLastState(state: LastScoutingState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // localStorage full or unavailable — silently ignore
  }
}
