import { Crosshair } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArchetypePickerModal,
  ColumnPicker,
  PlayerTable,
  Podium,
  ViewManager,
} from "@/features/scouting-view/components";
import {
  useArchetypes,
  useBlendedScores,
  useDualRoleScores,
} from "@/features/scouting-view/hooks";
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

export default function ScoutingView() {
  const {
    archetypes,
    ipOptions,
    opOptions,
    status: archetypeStatus,
  } = useArchetypes();
  const [availableMetrics, setAvailableMetrics] = useState<string[]>([]);
  const [archetypePickerOpen, setArchetypePickerOpen] = useState(false);

  const selectedIP = useScoutingStore((s) => s.selectedIP);
  const selectedOP = useScoutingStore((s) => s.selectedOP);
  const ipPositions = useScoutingStore((s) => s.ipPositions);
  const oopPositions = useScoutingStore((s) => s.oopPositions);
  const positionMatchMode = useScoutingStore((s) => s.positionMatchMode);
  const comparisonPool = useScoutingStore((s) => s.comparisonPool);
  const weight = useScoutingStore((s) => s.weight);
  const displayColumns = useScoutingStore((s) => s.displayColumns);
  const setSelectedIP = useScoutingStore((s) => s.setSelectedIP);
  const setSelectedOP = useScoutingStore((s) => s.setSelectedOP);
  const setIpPositions = useScoutingStore((s) => s.setIpPositions);
  const setOopPositions = useScoutingStore((s) => s.setOopPositions);
  const setPositionMatchMode = useScoutingStore((s) => s.setPositionMatchMode);
  const setComparisonPool = useScoutingStore((s) => s.setComparisonPool);
  const setWeight = useScoutingStore((s) => s.setWeight);
  const setDisplayColumns = useScoutingStore((s) => s.setDisplayColumns);
  const loadView = useScoutingStore((s) => s.loadView);
  const loadSavedViews = useScoutingStore((s) => s.loadSavedViews);

  const { playerData, loading, error } = useDualRoleScores({
    selectedIP,
    selectedOP,
    ipPositions,
    oopPositions,
    positionMatchMode,
    comparisonPool,
    displayColumns,
  });

  const blended = useBlendedScores(playerData, weight);

  const defaultColumns = useMemo(() => {
    if (displayColumns) {
      return displayColumns;
    }
    const ipNames = selectedIP?.metrics?.map((m) => m.metric_name) ?? [];
    const opNames = selectedOP?.metrics?.map((m) => m.metric_name) ?? [];
    return [...new Set([...ipNames, ...opNames])];
  }, [displayColumns, selectedIP, selectedOP]);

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

  const disabled = archetypeStatus === "loading" || ipOptions.length === 0;
  const hasSelection = !!(selectedIP || selectedOP);

  const podiumTitle = selectedIP?.name ?? selectedOP?.name ?? "";

  const pickerLabel = buildPickerLabel(
    ipPositions,
    oopPositions,
    selectedIP,
    selectedOP
  );

  return (
    <div className="flex h-full flex-col">
      <div className="border-[#242928] border-b px-8 py-5">
        <h1 className="font-semibold text-[#E1E3E1] text-lg">Scouting</h1>
      </div>

      {hasSelection && (
        <div className="flex flex-wrap items-end gap-3 px-8 py-4">
          <button
            className="rounded-md border border-[#242928] bg-[#1A1F1E] px-4 py-2 font-bold text-[#849585] text-xs uppercase tracking-widest transition-colors hover:border-[#849585] hover:text-[#E1E3E1] disabled:cursor-not-allowed disabled:opacity-50"
            disabled={disabled}
            onClick={() => setArchetypePickerOpen(true)}
            type="button"
          >
            {pickerLabel}
          </button>

          <ColumnPicker
            allMetrics={availableMetrics}
            disabled={disabled || !hasSelection}
            onChange={setDisplayColumns}
            selectedColumns={defaultColumns}
          />

          <ViewManager onLoadView={handleLoadView} />
        </div>
      )}

      <div className="min-h-0 flex-1 px-8 pb-4">
        {loading && (
          <div className="flex h-full items-center justify-center">
            <p className="text-[#849585] text-sm">Loading...</p>
          </div>
        )}

        {error && !loading && (
          <div className="flex h-full items-center justify-center">
            <p className="text-[#FF4D4D] text-sm">{error}</p>
          </div>
        )}

        {!(hasSelection || loading || error) && (
          <div className="flex h-full flex-col items-center justify-center">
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
                  className="mt-4 rounded-md bg-[#00FF88] px-5 py-2.5 font-bold text-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={disabled}
                  onClick={() => setArchetypePickerOpen(true)}
                  type="button"
                >
                  Select Archetypes
                </button>
              </div>
            </div>
          </div>
        )}

        {hasSelection && !(loading || error) && blended.length > 0 && (
          <div className="flex h-full flex-col gap-4">
            <Podium archetypeName={podiumTitle} players={blended} />
            <div className="min-h-0 flex-1">
              <PlayerTable data={blended} displayColumns={defaultColumns} />
            </div>
          </div>
        )}

        {hasSelection && !(loading || error) && blended.length === 0 && (
          <div className="flex h-full items-center justify-center">
            <p className="text-[#849585] text-sm">
              No players match the selected filters.
            </p>
          </div>
        )}
      </div>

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
    </div>
  );
}
