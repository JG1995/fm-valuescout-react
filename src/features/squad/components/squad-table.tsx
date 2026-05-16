import { AlertCircle, Crosshair, Users } from "lucide-react";
import { useNavigate } from "react-router";
import { MetricPickerModal } from "@/features/archetype-editor/components/metric-picker-modal";
import { ArchetypeIndicator } from "@/features/scouting-view/components/archetype-indicator";
import { ArchetypePickerModal } from "@/features/scouting-view/components/archetype-picker-modal";
import PlayerTable from "@/features/scouting-view/components/player-table";
import { ViewLoadPopover } from "@/features/scouting-view/components/view-load-popover";
import { ViewManageDialog } from "@/features/scouting-view/components/view-manage-dialog";
import { ViewSavePopover } from "@/features/scouting-view/components/view-save-popover";
import { useScoutingViewPage } from "@/features/scouting-view/hooks/use-scouting-view-page";

export function SquadTablePage() {
  const {
    archetypes,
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
    setDisplayColumns,
    searchLoading,
    fetchError,
    fetchStatus,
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
  } = useScoutingViewPage({ mode: "squad" });

  const navigate = useNavigate();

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
            <div className="mt-6 flex gap-2">
              <ArchetypeIndicator
                archetypeName={selectedIP?.name ?? null}
                onClick={() => {
                  setPickerStep(1);
                  setArchetypePickerOpen(true);
                }}
                phaseLabel="IP"
                positions={ipPositions}
              />
              <ArchetypeIndicator
                archetypeName={selectedOP?.name ?? null}
                onClick={() => {
                  setPickerStep(2);
                  setArchetypePickerOpen(true);
                }}
                phaseLabel="OOP"
                positions={oopPositions}
              />
            </div>
          )}
        </div>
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
        initialStep={pickerStep}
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
          setDisplayColumns(null);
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
