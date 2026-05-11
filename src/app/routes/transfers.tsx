import { AlertCircle } from "lucide-react";
import { ArchetypeSelector } from "@/features/scouting-view/components/archetype-selector";
import PlayerTable from "@/features/scouting-view/components/player-table";
import Podium from "@/features/scouting-view/components/podium";
import { useArchetypes } from "@/features/scouting-view/hooks/use-archetypes";
import { useBlendedScores } from "@/features/scouting-view/hooks/use-blended-scores";
import { useDualRoleScores } from "@/features/scouting-view/hooks/use-dual-role-scores";
import { useScoutingStore } from "@/stores/scouting-store";

export function TransfersPage() {
  const {
    ipOptions,
    opOptions,
    status: archetypeStatus,
    error: archetypeError,
  } = useArchetypes();

  const selectedIP = useScoutingStore((s) => s.selectedIP);
  const selectedOP = useScoutingStore((s) => s.selectedOP);
  const setSelectedIP = useScoutingStore((s) => s.setSelectedIP);
  const setSelectedOP = useScoutingStore((s) => s.setSelectedOP);
  const comparisonPool = useScoutingStore((s) => s.comparisonPool);
  const setComparisonPool = useScoutingStore((s) => s.setComparisonPool);
  const weight = useScoutingStore((s) => s.weight);
  const setWeight = useScoutingStore((s) => s.setWeight);
  const requireAllPositions = useScoutingStore((s) => s.requireAllPositions);
  const setRequireAllPositions = useScoutingStore(
    (s) => s.setRequireAllPositions
  );

  const {
    playerData,
    loading: searchLoading,
    error: fetchError,
    fetchStatus,
  } = useDualRoleScores({
    selectedIP,
    selectedOP,
    comparisonPool,
    requireAllPositions,
  });

  const blendedData = useBlendedScores(playerData, weight);

  const podiumName = [selectedIP?.label, selectedOP?.label]
    .filter(Boolean)
    .join(" / ");

  return (
    <div className="flex h-full flex-col overflow-hidden p-6">
      <div className="flex justify-between gap-6">
        <div>
          <h1 className="font-semibold text-[#E1E3E1] text-[24px] leading-tight tracking-tight">
            Transfers
          </h1>

          <ArchetypeSelector
            comparisonPool={comparisonPool}
            disabled={archetypeStatus === "loading"}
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

      {fetchStatus === "results" && blendedData.length > 0 && (
        <div className="mt-6 min-h-0 flex-1">
          <PlayerTable
            data={blendedData}
            inPossession={
              selectedIP ? { metrics: selectedIP.metrics } : undefined
            }
            outPossession={
              selectedOP ? { metrics: selectedOP.metrics } : undefined
            }
          />
        </div>
      )}

      {fetchStatus === "results" && blendedData.length === 0 && (
        <p className="mt-6 text-[#B9CBB9] text-sm">
          No players found for this selection.
        </p>
      )}
    </div>
  );
}

export const Component = TransfersPage;
