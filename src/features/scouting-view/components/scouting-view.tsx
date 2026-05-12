import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArchetypeSelector,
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

export default function ScoutingView() {
  const { ipOptions, opOptions, status: archetypeStatus } = useArchetypes();
  const [availableMetrics, setAvailableMetrics] = useState<string[]>([]);

  const selectedIP = useScoutingStore((s) => s.selectedIP);
  const selectedOP = useScoutingStore((s) => s.selectedOP);
  const comparisonPool = useScoutingStore((s) => s.comparisonPool);
  const requireAllPositions = useScoutingStore((s) => s.requireAllPositions);
  const weight = useScoutingStore((s) => s.weight);
  const displayColumns = useScoutingStore((s) => s.displayColumns);
  const setSelectedIP = useScoutingStore((s) => s.setSelectedIP);
  const setSelectedOP = useScoutingStore((s) => s.setSelectedOP);
  const setComparisonPool = useScoutingStore((s) => s.setComparisonPool);
  const setRequireAllPositions = useScoutingStore(
    (s) => s.setRequireAllPositions
  );
  const setWeight = useScoutingStore((s) => s.setWeight);
  const setDisplayColumns = useScoutingStore((s) => s.setDisplayColumns);
  const loadView = useScoutingStore((s) => s.loadView);
  const loadSavedViews = useScoutingStore((s) => s.loadSavedViews);

  const { playerData, loading, error } = useDualRoleScores({
    selectedIP,
    selectedOP,
    comparisonPool,
    requireAllPositions,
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

  const podiumTitle = selectedIP?.name ?? selectedOP?.name ?? "";

  return (
    <div className="flex h-full flex-col">
      <div className="border-[#242928] border-b px-8 py-5">
        <h1 className="font-semibold text-[#E1E3E1] text-lg">Scouting</h1>
      </div>

      <div className="flex flex-wrap items-end gap-3 px-8 py-4">
        <ArchetypeSelector
          comparisonPool={comparisonPool}
          disabled={disabled}
          ipOptions={ipOptions}
          onComparisonPoolToggle={() =>
            setComparisonPool(
              comparisonPool === "position" ? "all" : "position"
            )
          }
          onIPChange={setSelectedIP}
          onOPChange={setSelectedOP}
          onRequireAllPositionsToggle={() =>
            setRequireAllPositions(!requireAllPositions)
          }
          onWeightChange={setWeight}
          opOptions={opOptions}
          requireAllPositions={requireAllPositions}
          selectedIP={selectedIP}
          selectedOP={selectedOP}
          weight={weight}
        />

        <ColumnPicker
          allMetrics={availableMetrics}
          disabled={disabled || !(selectedIP || selectedOP)}
          onChange={setDisplayColumns}
          selectedColumns={defaultColumns}
        />

        <ViewManager onLoadView={handleLoadView} />
      </div>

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

        {!(loading || error) && blended.length > 0 && (
          <div className="flex h-full flex-col gap-4">
            <Podium archetypeName={podiumTitle} players={blended} />
            <div className="min-h-0 flex-1">
              <PlayerTable data={blended} displayColumns={defaultColumns} />
            </div>
          </div>
        )}

        {!(loading || error) && blended.length === 0 && (
          <div className="flex h-full items-center justify-center">
            <p className="text-[#849585] text-sm">
              {selectedIP || selectedOP
                ? "No players match the selected filters."
                : "Select an archetype to start scouting."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
