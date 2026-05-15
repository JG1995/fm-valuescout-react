import { AlertCircle, Crosshair, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { MetricPickerModal } from "@/features/archetype-editor/components/metric-picker-modal";
import { ArchetypePickerModal } from "@/features/scouting-view/components/archetype-picker-modal";
import PlayerTable from "@/features/scouting-view/components/player-table";
import Podium from "@/features/scouting-view/components/podium";
import { ViewLoadPopover } from "@/features/scouting-view/components/view-load-popover";
import { ViewManageDialog } from "@/features/scouting-view/components/view-manage-dialog";
import { ViewSavePopover } from "@/features/scouting-view/components/view-save-popover";
import { useArchetypes } from "@/features/scouting-view/hooks/use-archetypes";
import { useBlendedScores } from "@/features/scouting-view/hooks/use-blended-scores";
import { useDualRoleScores } from "@/features/scouting-view/hooks/use-dual-role-scores";
import type { ScoutingView as ScoutingViewType } from "@/features/scouting-view/types/views";
import { getAvailableMetrics } from "@/lib/tauri";
import { useScoutingStore } from "@/stores/scouting-store";

function buildPickerLabel(
  ipPositions: string[],
  oopPositions: string[],
  selectedIP: { name: string } | null,
  selectedOP: { name: string } | null
): string {
  const allPositions = [...new Set([...ipPositions, ...oopPositions])];
  if (allPositions.length === 0) {
    return "Select Archetypes";
  }
  const posLabel = allPositions.join(", ");
  const ipLabel = selectedIP?.name ?? "None";
  const opLabel = selectedOP?.name ?? "None";
  if (!(selectedIP || selectedOP)) {
    return `${posLabel} — No Archetype`;
  }
  return `${posLabel} — IP: ${ipLabel}, OOP: ${opLabel}`;
}

export function SquadTablePage() {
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
  const activeViewId = useScoutingStore((s) => s.activeViewId);
  const views = useScoutingStore((s) => s.views);
  const saveView = useScoutingStore((s) => s.saveView);

  const [availableMetrics, setAvailableMetrics] = useState<string[]>([]);
  const [columnPickerOpen, setColumnPickerOpen] = useState(false);
  const [viewSaveOpen, setViewSaveOpen] = useState(false);
  const [viewLoadOpen, setViewLoadOpen] = useState(false);
  const [viewManageOpen, setViewManageOpen] = useState(false);
  const [archetypePickerOpen, setArchetypePickerOpen] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const savedFlashTimer = useRef<ReturnType<typeof setTimeout>>(null);
  const navigate = useNavigate();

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

  const defaultColumns = useMemo(() => {
    if (displayColumns) {
      return displayColumns;
    }
    const ipNames = selectedIP?.metrics?.map((m) => m.metric_name) ?? [];
    const opNames = selectedOP?.metrics?.map((m) => m.metric_name) ?? [];
    return [...new Set([...ipNames, ...opNames])];
  }, [displayColumns, selectedIP, selectedOP]);

  const podiumName = [selectedIP?.label, selectedOP?.label]
    .filter(Boolean)
    .join(" / ");

  const hasSquad =
    fetchStatus === "results" && blendedData.some((r) => r.source === 1);

  const hasSelection = !!(selectedIP || selectedOP);

  const pickerLabel = buildPickerLabel(
    ipPositions,
    oopPositions,
    selectedIP,
    selectedOP
  );

  return (
    <div className="flex h-full flex-col overflow-hidden p-6">
      <div className="flex justify-between gap-6">
        <div>
          <h1 className="font-semibold text-[#E1E3E1] text-[24px] leading-tight tracking-tight">
            Squad Table
            {hasSquad && (
              <span className="ml-2 font-normal text-[#B9CBB9] text-base">
                ({squadData.length} players)
              </span>
            )}
          </h1>

          {hasSelection && (
            <div className="mt-6">
              <button
                className="rounded-md border border-[#242928] bg-[#1A1F1E] px-4 py-2 font-bold text-[#849585] text-xs uppercase tracking-widest transition-colors hover:border-[#849585] hover:text-[#E1E3E1]"
                onClick={() => setArchetypePickerOpen(true)}
                type="button"
              >
                {pickerLabel}
              </button>
            </div>
          )}
        </div>

        {fetchStatus === "results" && squadData.length > 0 && (
          <div className="shrink-0">
            <Podium archetypeName={podiumName} players={squadData} />
          </div>
        )}
      </div>

      {archetypeStatus === "loading" && (
        <p className="mt-6 text-[#B9CBB9] text-sm">Loading archetypes…</p>
      )}

      {archetypeStatus === "error" && (
        <div className="mt-6 flex items-start gap-2 rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF4D4D]" />
          <p className="text-[#E1E3E1] text-sm">{archetypeError}</p>
        </div>
      )}

      {fetchStatus === "no-data" && (
        <div className="mt-6 flex flex-col items-center justify-center gap-4 rounded-lg border border-[#242928] bg-[#191c1b] p-12">
          <Users className="h-12 w-12 text-[#B9CBB9]" />
          <div className="text-center">
            <p className="font-semibold text-[#E1E3E1] text-lg">
              No squad data imported
            </p>
            <p className="mt-1 text-[#B9CBB9] text-sm">
              Import your squad CSV to analyze your team against the scouting
              pool.
            </p>
            <button
              className="mt-4 rounded-md bg-[#00FF88] px-4 py-2 font-semibold text-black text-sm transition-opacity hover:opacity-90"
              onClick={() => navigate("/transfers")}
              type="button"
            >
              Import Data
            </button>
          </div>
        </div>
      )}

      {fetchStatus === "error" && (
        <div className="mt-6 flex items-start gap-2 rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF4D4D]" />
          <p className="text-[#E1E3E1] text-sm">{fetchError}</p>
        </div>
      )}

      {searchLoading && (
        <p className="mt-6 text-[#B9CBB9] text-sm">Loading player data…</p>
      )}

      {!(hasSelection || searchLoading) && archetypeStatus !== "loading" && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
          <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-[#242928] bg-[#191c1b] p-12">
            <Crosshair className="h-12 w-12 text-[#B9CBB9]" />
            <div className="text-center">
              <p className="font-semibold text-[#E1E3E1] text-lg">
                Select Archetypes
              </p>
              <p className="mt-1 text-[#B9CBB9] text-sm">
                Choose positions and archetypes to analyze your squad.
              </p>
              <button
                className="mt-4 rounded-md bg-[#00FF88] px-5 py-2.5 font-bold text-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90"
                onClick={() => setArchetypePickerOpen(true)}
                type="button"
              >
                Select Archetypes
              </button>
            </div>
          </div>
        </div>
      )}

      {fetchStatus === "results" && squadData.length > 0 && (
        <div className="mt-6 min-h-0 flex-1">
          <PlayerTable
            data={squadData}
            displayColumns={defaultColumns}
            onCustomizeView={handleCustomizeView}
            onLoadView={() => setViewLoadOpen(true)}
            onManageViews={handleManageViews}
            onSaveView={handleSaveView}
          />
        </div>
      )}

      {hasSquad && squadData.length === 0 && hasSelection && (
        <div className="mt-6 flex items-center gap-2 rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4">
          <AlertCircle className="h-5 w-5 text-[#FF4D4D]" />
          <p className="text-[#E1E3E1] text-sm">
            No squad players match this archetype selection.
          </p>
        </div>
      )}

      <ArchetypePickerModal
        archetypes={archetypes}
        comparisonPool={comparisonPool}
        ipPositions={ipPositions}
        onClose={() => setArchetypePickerOpen(false)}
        onConfirm={(data) => {
          setIpPositions(data.ipPositions);
          setOopPositions(data.oopPositions);
          setPositionMatchMode(data.positionMatchMode);
          setSelectedIP(data.selectedIP);
          setSelectedOP(data.selectedOP);
          setWeight(data.weight);
          setComparisonPool(data.comparisonPool);
          setArchetypePickerOpen(false);
        }}
        oopPositions={oopPositions}
        open={archetypePickerOpen}
        positionMatchMode={positionMatchMode}
        selectedIP={selectedIP}
        selectedOP={selectedOP}
        weight={weight}
      />

      <MetricPickerModal
        allMetrics={availableMetrics}
        onAdd={setDisplayColumns}
        onClose={() => setColumnPickerOpen(false)}
        open={columnPickerOpen}
        selectedMetrics={defaultColumns}
        showSelected
      />

      <ViewSavePopover onOpenChange={setViewSaveOpen} open={viewSaveOpen} />

      <ViewLoadPopover
        onLoadView={handleLoadView}
        onOpenChange={setViewLoadOpen}
        open={viewLoadOpen}
      />

      <ViewManageDialog
        onLoadView={handleLoadView}
        onOpenChange={setViewManageOpen}
        open={viewManageOpen}
      />

      {savedFlash && (
        <div className="fixed top-4 right-4 z-50 rounded-md border border-[#00FF88]/30 bg-[#1A1F1E] px-3 py-2 shadow-lg">
          <span className="font-medium text-[#00FF88] text-sm">View saved</span>
        </div>
      )}
    </div>
  );
}

export const Component = SquadTablePage;
