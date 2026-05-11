import type { SortingState } from "@tanstack/react-table";
import { create } from "zustand";
import type { ArchetypeOption } from "@/features/scouting-view/types";

type Updater<T> = T | ((prev: T) => T);

interface ScoutingState {
  comparisonPool: "position" | "all";
  requireAllPositions: boolean;
  selectedIP: ArchetypeOption | null;
  selectedOP: ArchetypeOption | null;
  setComparisonPool: (v: "position" | "all") => void;
  setRequireAllPositions: (v: boolean) => void;
  setSelectedIP: (opt: ArchetypeOption | null) => void;
  setSelectedOP: (opt: ArchetypeOption | null) => void;
  setSorting: (sorting: Updater<SortingState>) => void;
  setWeight: (w: number) => void;
  sorting: SortingState;
  weight: number;
}

function computeWeight(
  ip: ArchetypeOption | null,
  op: ArchetypeOption | null,
  fallback: number
): number {
  if (ip && op) {
    return 50;
  }
  if (ip) {
    return 100;
  }
  if (op) {
    return 0;
  }
  return fallback;
}

export const useScoutingStore = create<ScoutingState>((set) => ({
  comparisonPool: "position",
  requireAllPositions: false,
  selectedIP: null,
  selectedOP: null,
  sorting: [{ id: "quality_score", desc: true }],
  weight: 50,

  setSelectedIP: (opt) =>
    set((state) => ({
      selectedIP: opt,
      weight: computeWeight(opt, state.selectedOP, state.weight),
    })),

  setSelectedOP: (opt) =>
    set((state) => ({
      selectedOP: opt,
      weight: computeWeight(state.selectedIP, opt, state.weight),
    })),

  setComparisonPool: (comparisonPool) => set({ comparisonPool }),

  setRequireAllPositions: (requireAllPositions) => set({ requireAllPositions }),

  setSorting: (sorting) =>
    set((state) => ({
      sorting: typeof sorting === "function" ? sorting(state.sorting) : sorting,
    })),

  setWeight: (weight) => set({ weight }),
}));
