import type { SortingState } from "@tanstack/react-table";
import { create } from "zustand";
import type { ArchetypeOption } from "@/features/scouting-view/types";
import type { ScoutingView } from "@/features/scouting-view/types/views";
import {
  loadLastState,
  saveLastState,
} from "@/features/scouting-view/utils/last-state-persistence";
import {
  loadViews,
  saveViews,
} from "@/features/scouting-view/utils/views-persistence";

type Updater<T> = T | ((prev: T) => T);

interface ScoutingState {
  _lastStateRestored: boolean;
  activeViewId: string | null;
  comparisonPool: "position" | "all";
  deleteView: (id: string) => void;

  displayColumns: string[] | null;
  ipPositions: string[];
  isViewModified: boolean;

  loadSavedViews: () => void;
  loadView: (
    view: ScoutingView,
    ip: ArchetypeOption | null,
    op: ArchetypeOption | null
  ) => void;
  oopPositions: string[];
  positionMatchMode: "any" | "all";
  renameView: (id: string, newName: string) => void;
  resetView: () => void;
  restoreLastState: (
    ipOptions: ArchetypeOption[],
    opOptions: ArchetypeOption[]
  ) => void;
  saveView: (name: string) => void;
  selectedIP: ArchetypeOption | null;
  selectedOP: ArchetypeOption | null;

  setComparisonPool: (v: "position" | "all") => void;
  setDisplayColumns: (cols: string[] | null) => void;
  setIpPositions: (positions: string[]) => void;
  setOopPositions: (positions: string[]) => void;
  setPositionMatchMode: (mode: "any" | "all") => void;
  setSelectedIP: (opt: ArchetypeOption | null) => void;
  setSelectedOP: (opt: ArchetypeOption | null) => void;
  setSorting: (sorting: Updater<SortingState>) => void;
  setWeight: (w: number) => void;
  sorting: SortingState;

  views: ScoutingView[];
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

export const useScoutingStore = create<ScoutingState>((set, get) => ({
  _lastStateRestored: false,
  comparisonPool: "position",
  ipPositions: [],
  oopPositions: [],
  positionMatchMode: "all",
  selectedIP: null,
  selectedOP: null,
  sorting: [{ id: "quality_score", desc: true }],
  weight: 50,
  displayColumns: null,
  views: [],
  activeViewId: null,
  isViewModified: false,

  setSelectedIP: (opt) =>
    set((state) => ({
      selectedIP: opt,
      weight: computeWeight(opt, state.selectedOP, state.weight),
      activeViewId: null,
      isViewModified: false,
    })),

  setSelectedOP: (opt) =>
    set((state) => ({
      selectedOP: opt,
      weight: computeWeight(state.selectedIP, opt, state.weight),
      activeViewId: null,
      isViewModified: false,
    })),

  setIpPositions: (ipPositions) =>
    set((state) => ({
      ipPositions,
      isViewModified: !!state.activeViewId,
    })),

  setOopPositions: (oopPositions) =>
    set((state) => ({
      oopPositions,
      isViewModified: !!state.activeViewId,
    })),

  setPositionMatchMode: (positionMatchMode) =>
    set((state) => ({
      positionMatchMode,
      isViewModified: !!state.activeViewId,
    })),

  setComparisonPool: (comparisonPool) =>
    set((state) => ({
      comparisonPool,
      isViewModified: !!state.activeViewId,
    })),

  setSorting: (sorting) =>
    set((state) => ({
      sorting: typeof sorting === "function" ? sorting(state.sorting) : sorting,
      isViewModified: !!state.activeViewId,
    })),

  setWeight: (weight) =>
    set((state) => ({
      weight,
      isViewModified: !!state.activeViewId,
    })),

  setDisplayColumns: (cols) =>
    set((state) => ({
      displayColumns: cols,
      isViewModified: !!state.activeViewId,
    })),

  loadSavedViews: () => {
    set({ views: loadViews() });
  },

  saveView: (name) => {
    const state = get();
    const id = state.activeViewId ?? crypto.randomUUID();
    const isNew = !state.views.some((v) => v.id === id);

    const view: ScoutingView = {
      id,
      name,
      createdAt: Date.now(),
      displayColumns: state.displayColumns,
      comparisonPool: state.comparisonPool,
      ipPositions: state.ipPositions,
      oopPositions: state.oopPositions,
      positionMatchMode: state.positionMatchMode,
      selectedIPName: state.selectedIP?.name ?? null,
      selectedIPPhase: state.selectedIP?.phase ?? null,
      selectedOPName: state.selectedOP?.name ?? null,
      selectedOPPhase: state.selectedOP?.phase ?? null,
      weight: state.weight,
      sorting: state.sorting,
    };

    const updated = isNew
      ? [...state.views, view]
      : state.views.map((v) => (v.id === id ? view : v));

    saveViews(updated);
    set({ views: updated, activeViewId: id, isViewModified: false });
  },

  loadView: (view, ip, op) => {
    set({
      selectedIP: ip,
      selectedOP: op,
      displayColumns: view.displayColumns,
      comparisonPool: view.comparisonPool,
      ipPositions: view.ipPositions ?? [],
      oopPositions: view.oopPositions ?? [],
      positionMatchMode: view.positionMatchMode ?? "all",
      weight: view.weight ?? 50,
      sorting: view.sorting ?? [{ id: "quality_score", desc: true }],
      activeViewId: view.id,
      isViewModified: false,
    });
  },

  deleteView: (id) => {
    const state = get();
    const updated = state.views.filter((v) => v.id !== id);
    saveViews(updated);
    set({
      views: updated,
      activeViewId: state.activeViewId === id ? null : state.activeViewId,
      isViewModified: state.activeViewId === id ? false : state.isViewModified,
    });
  },

  renameView: (id, newName) => {
    const state = get();
    const updated = state.views.map((v) =>
      v.id === id ? { ...v, name: newName } : v
    );
    saveViews(updated);
    set({ views: updated });
  },

  resetView: () => {
    set({ activeViewId: null, isViewModified: false });
  },

  restoreLastState: (ipOptions, opOptions) => {
    const state = get();
    if (state._lastStateRestored) {
      return;
    }

    const lastState = loadLastState();
    if (!lastState) {
      set({ _lastStateRestored: true });
      return;
    }

    const allOptions = [...ipOptions, ...opOptions];
    const ip =
      allOptions.find(
        (a) =>
          a.name === lastState.selectedIPName &&
          a.phase === lastState.selectedIPPhase
      ) ?? null;
    const op =
      allOptions.find(
        (a) =>
          a.name === lastState.selectedOPName &&
          a.phase === lastState.selectedOPPhase
      ) ?? null;

    set({
      selectedIP: ip,
      selectedOP: op,
      displayColumns: lastState.displayColumns,
      comparisonPool: lastState.comparisonPool,
      ipPositions: lastState.ipPositions ?? [],
      oopPositions: lastState.oopPositions ?? [],
      positionMatchMode: lastState.positionMatchMode ?? "all",
      weight: lastState.weight ?? 50,
      sorting: lastState.sorting ?? [{ id: "quality_score", desc: true }],
      _lastStateRestored: true,
    });
  },
}));

let _lastStateSaveTimer: ReturnType<typeof setTimeout> | null = null;

useScoutingStore.subscribe((state, prevState) => {
  if (!state._lastStateRestored) {
    return;
  }

  const tracked: (keyof ScoutingState)[] = [
    "displayColumns",
    "sorting",
    "weight",
    "comparisonPool",
    "ipPositions",
    "oopPositions",
    "positionMatchMode",
    "selectedIP",
    "selectedOP",
  ];

  if (!tracked.some((key) => state[key] !== prevState[key])) {
    return;
  }

  if (_lastStateSaveTimer) {
    clearTimeout(_lastStateSaveTimer);
  }
  _lastStateSaveTimer = setTimeout(() => {
    const s = useScoutingStore.getState();
    saveLastState({
      displayColumns: s.displayColumns,
      comparisonPool: s.comparisonPool,
      ipPositions: s.ipPositions,
      oopPositions: s.oopPositions,
      positionMatchMode: s.positionMatchMode,
      selectedIPName: s.selectedIP?.name ?? null,
      selectedIPPhase: s.selectedIP?.phase ?? null,
      selectedOPName: s.selectedOP?.name ?? null,
      selectedOPPhase: s.selectedOP?.phase ?? null,
      weight: s.weight,
      sorting: s.sorting,
    });
    _lastStateSaveTimer = null;
  }, 500);
});
