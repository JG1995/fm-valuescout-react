import { AlertCircle, Crosshair, Loader2, Search, Upload } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MetricPickerModal } from "@/features/archetype-editor/components/metric-picker-modal";
import { useDirectImport } from "@/features/import-csv/hooks/use-direct-import";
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
import { getAvailableMetrics, getDataStatus } from "@/lib/tauri";
import type { DataStatus } from "@/lib/types";
import { useScoutingStore } from "@/stores/scouting-store";

function TransfersEmptyState({ onImported }: { onImported: () => void }) {
  const { status, progress, errorMessage, start, reset } =
    useDirectImport("scouting");

  useEffect(() => {
    if (status === "success") {
      onImported();
      reset();
    }
  }, [status, onImported, reset]);

  const isBusy = status === "picking" || status === "importing";

  return (
    <div className="flex h-full flex-col items-center justify-center p-6">
      <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-[#242928] bg-[#191c1b] p-12">
        <Search className="h-12 w-12 text-[#B9CBB9]" />
        <div className="text-center">
          <p className="font-semibold text-[#E1E3E1] text-lg">
            No scouting data found
          </p>
          <p className="mt-1 text-[#B9CBB9] text-sm">
            Import your scouting CSV to start analyzing players.
          </p>

          {status !== "importing" && (
            <button
              className="mt-4 rounded-md bg-[#00FF88] px-4 py-2 font-semibold text-black text-sm transition-opacity hover:opacity-90"
              disabled={isBusy}
              onClick={start}
              type="button"
            >
              <span className="flex items-center gap-2">
                <Upload className="h-4 w-4" />
                Upload Scouting CSV
              </span>
            </button>
          )}

          {status === "importing" && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-[#00FF88]" />
                <span className="text-[#B9CBB9] text-sm">Importing…</span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-[#242928]">
                <div
                  className="h-full rounded-full bg-[#00FF88] transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {status === "error" && (
            <div className="mt-4 flex items-start gap-2 rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4 text-left">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF4D4D]" />
              <p className="text-[#E1E3E1] text-sm">{errorMessage}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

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

export function TransfersPage() {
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
  const [dataStatus, setDataStatus] = useState<DataStatus | null>(null);
  const [dataStatusLoading, setDataStatusLoading] = useState(true);
  const [columnPickerOpen, setColumnPickerOpen] = useState(false);
  const [viewSaveOpen, setViewSaveOpen] = useState(false);
  const [viewLoadOpen, setViewLoadOpen] = useState(false);
  const [viewManageOpen, setViewManageOpen] = useState(false);
  const [archetypePickerOpen, setArchetypePickerOpen] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const savedFlashTimer = useRef<ReturnType<typeof setTimeout>>(null);

  const loadDataStatus = useCallback(async () => {
    setDataStatusLoading(true);
    const s = await getDataStatus();
    setDataStatus(s);
    setDataStatusLoading(false);
  }, []);

  useEffect(() => {
    loadDataStatus();
  }, [loadDataStatus]);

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

  const hasSelection = !!(selectedIP || selectedOP);

  const pickerLabel = buildPickerLabel(
    ipPositions,
    oopPositions,
    selectedIP,
    selectedOP
  );

  if (dataStatusLoading) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <Loader2 className="h-6 w-6 animate-spin text-[#00FF88]" />
      </div>
    );
  }

  if (dataStatus && !dataStatus.has_scouting) {
    return <TransfersEmptyState onImported={loadDataStatus} />;
  }

  return (
    <div className="flex h-full flex-col overflow-hidden p-6">
      <div className="flex justify-between gap-6">
        <div>
          <h1 className="font-semibold text-[#E1E3E1] text-[24px] leading-tight tracking-tight">
            Transfers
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

        {fetchStatus === "results" && blendedData.length > 0 && (
          <div className="shrink-0">
            <Podium archetypeName={podiumName} players={blendedData} />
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
        <div className="mt-6 flex items-center gap-2 rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4">
          <AlertCircle className="h-5 w-5 text-[#FF4D4D]" />
          <p className="text-[#E1E3E1] text-sm">{fetchError}</p>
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
                Choose positions and archetypes to start scouting players.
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

      {fetchStatus === "results" && blendedData.length > 0 && (
        <div className="mt-6 min-h-0 flex-1">
          <PlayerTable
            data={blendedData}
            displayColumns={defaultColumns}
            onCustomizeView={handleCustomizeView}
            onLoadView={() => setViewLoadOpen(true)}
            onManageViews={handleManageViews}
            onSaveView={handleSaveView}
          />
        </div>
      )}

      {fetchStatus === "results" &&
        blendedData.length === 0 &&
        hasSelection && (
          <p className="mt-6 text-[#B9CBB9] text-sm">
            No players found for this selection.
          </p>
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

export const Component = TransfersPage;
