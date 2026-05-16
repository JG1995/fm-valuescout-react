import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useArchetypes } from "@/hooks/use-archetypes";
import { useBlendedScores } from "@/hooks/use-blended-scores";
import { useDualRoleScores } from "@/hooks/use-dual-role-scores";
import { getAvailableMetrics, getDataStatus } from "@/lib/tauri";
import type { DataStatus } from "@/lib/types";
import { useScoutingStore } from "@/stores/scouting-store";
import type { ScoutingView as ScoutingViewType } from "@/types/scouting-view";

export type ScoutingMode = "transfers" | "squad";

export interface UseScoutingViewPageOptions {
  mode: ScoutingMode;
}

export function useScoutingViewPage({ mode }: UseScoutingViewPageOptions) {
  const {
    archetypes,
    ipOptions,
    opOptions,
    status: archetypeStatus,
    error: archetypeError,
  } = useArchetypes();

  const selectedIP = useScoutingStore((s) => s.selectedIP);
  const selectedOP = useScoutingStore((s) => s.selectedOP);
  const setSelectedIP = useScoutingStore((s) => s.setSelectedIP);
  const setSelectedOP = useScoutingStore((s) => s.setSelectedOP);
  const ipPositions = useScoutingStore((s) => s.ipPositions);
  const oopPositions = useScoutingStore((s) => s.oopPositions);
  const setIpPositions = useScoutingStore((s) => s.setIpPositions);
  const setOopPositions = useScoutingStore((s) => s.setOopPositions);
  const positionMatchMode = useScoutingStore((s) => s.positionMatchMode);
  const setPositionMatchMode = useScoutingStore((s) => s.setPositionMatchMode);
  const comparisonPool = useScoutingStore((s) => s.comparisonPool);
  const setComparisonPool = useScoutingStore((s) => s.setComparisonPool);
  const weight = useScoutingStore((s) => s.weight);
  const setWeight = useScoutingStore((s) => s.setWeight);
  const displayColumns = useScoutingStore((s) => s.displayColumns);
  const setDisplayColumns = useScoutingStore((s) => s.setDisplayColumns);
  const loadView = useScoutingStore((s) => s.loadView);
  const loadSavedViews = useScoutingStore((s) => s.loadSavedViews);
  const restoreLastState = useScoutingStore((s) => s.restoreLastState);
  const activeViewId = useScoutingStore((s) => s.activeViewId);
  const views = useScoutingStore((s) => s.views);
  const saveView = useScoutingStore((s) => s.saveView);

  const [availableMetrics, setAvailableMetrics] = useState<string[]>([]);
  const [columnPickerOpen, setColumnPickerOpen] = useState(false);
  const [viewSaveOpen, setViewSaveOpen] = useState(false);
  const [viewLoadOpen, setViewLoadOpen] = useState(false);
  const [viewManageOpen, setViewManageOpen] = useState(false);
  const [archetypePickerOpen, setArchetypePickerOpen] = useState(false);
  const [pickerStep, setPickerStep] = useState<1 | 2>(1);
  const [savedFlash, setSavedFlash] = useState(false);
  const savedFlashTimer = useRef<ReturnType<typeof setTimeout>>(null);

  const [dataStatus, setDataStatus] = useState<DataStatus | null>(null);
  const [dataStatusLoading, setDataStatusLoading] = useState(
    mode === "transfers"
  );

  const loadDataStatus = useCallback(async () => {
    setDataStatusLoading(true);
    const s = await getDataStatus();
    setDataStatus(s);
    setDataStatusLoading(false);
  }, []);

  useEffect(() => {
    if (mode === "transfers") {
      loadDataStatus();
    }
  }, [mode, loadDataStatus]);

  useEffect(() => {
    getAvailableMetrics()
      .then(setAvailableMetrics)
      .catch(() => {
        /* metrics unavailable */
      });
  }, []);

  useEffect(() => {
    loadSavedViews();
  }, [loadSavedViews]);

  useEffect(() => {
    restoreLastState(ipOptions, opOptions);
  }, [ipOptions, opOptions, restoreLastState]);

  const handleLoadView = useCallback(
    (view: ScoutingViewType) => {
      const allOptions = [...ipOptions, ...opOptions];
      const ip =
        allOptions.find(
          (a) =>
            a.name === view.selectedIPName && a.phase === view.selectedIPPhase
        ) ?? null;
      const op =
        allOptions.find(
          (a) =>
            a.name === view.selectedOPName && a.phase === view.selectedOPPhase
        ) ?? null;
      loadView(view, ip, op);
    },
    [ipOptions, opOptions, loadView]
  );

  function handleCustomizeView() {
    setColumnPickerOpen(true);
  }

  function handleSaveView() {
    if (activeViewId) {
      const current = views.find((v) => v.id === activeViewId);
      if (current) {
        saveView(current.name);
      }
      setSavedFlash(true);
      if (savedFlashTimer.current) {
        clearTimeout(savedFlashTimer.current);
      }
      savedFlashTimer.current = setTimeout(() => setSavedFlash(false), 1500);
    } else {
      setViewSaveOpen(true);
    }
  }

  function handleManageViews() {
    setViewManageOpen(true);
  }

  const {
    playerData,
    loading: searchLoading,
    error: fetchError,
    fetchStatus,
  } = useDualRoleScores({
    selectedIP,
    selectedOP,
    ipPositions,
    oopPositions,
    positionMatchMode,
    comparisonPool,
    displayColumns,
  });

  const blendedData = useBlendedScores(playerData, weight);

  const squadData = useMemo(
    () => blendedData.filter((r) => r.source === 1),
    [blendedData]
  );

  const hasSquad =
    fetchStatus === "results" && blendedData.some((r) => r.source === 1);

  const defaultColumns = useMemo(() => {
    if (displayColumns) {
      return displayColumns;
    }
    const ipNames = selectedIP?.metrics?.map((m) => m.metric_name) ?? [];
    const opNames = selectedOP?.metrics?.map((m) => m.metric_name) ?? [];
    return [...new Set([...ipNames, ...opNames])];
  }, [displayColumns, selectedIP, selectedOP]);

  const hasSelection = !!(selectedIP || selectedOP);

  return {
    mode,
    archetypes,
    ipOptions,
    opOptions,
    archetypeStatus,
    archetypeError,
    selectedIP,
    selectedOP,
    setSelectedIP,
    setSelectedOP,
    ipPositions,
    oopPositions,
    setIpPositions,
    setOopPositions,
    positionMatchMode,
    setPositionMatchMode,
    comparisonPool,
    setComparisonPool,
    weight,
    setWeight,
    displayColumns,
    setDisplayColumns,
    activeViewId,
    views,
    playerData,
    searchLoading,
    fetchError,
    fetchStatus,
    blendedData,
    squadData,
    hasSquad,
    defaultColumns,
    hasSelection,
    availableMetrics,
    columnPickerOpen,
    setColumnPickerOpen,
    viewSaveOpen,
    setViewSaveOpen,
    viewLoadOpen,
    setViewLoadOpen,
    viewManageOpen,
    setViewManageOpen,
    archetypePickerOpen,
    setArchetypePickerOpen,
    pickerStep,
    setPickerStep,
    handleLoadView,
    handleCustomizeView,
    handleSaveView,
    handleManageViews,
    savedFlash,
    dataStatus,
    dataStatusLoading,
    loadDataStatus,
  };
}
