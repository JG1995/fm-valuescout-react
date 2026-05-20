import { ArrowLeft, Loader2, Save, Sparkles } from "lucide-react";
import { useNavigate } from "react-router";
import { formatPosition } from "@/util";
import { useStartingXi } from "../hooks/use-starting-xi";
import { OptimizerWarningModal } from "./optimizer-warning-modal";
import { PitchMap } from "./pitch-map";
import { PlayerPanel } from "./player-panel";
import { StartingXiErrorState } from "./starting-xi-error-state";
import { StartingXiLoadingState } from "./starting-xi-loading-state";

export function StartingXIPage() {
  const navigate = useNavigate();
  const {
    tactic,
    pageLoading,
    pageError,
    selectedNodeId,
    selectedNode,
    nodePicks,
    playerData,
    tableError,
    tableFetchStatus,
    saveState,
    optimizerWarningOpen,
    optimizerLoading,
    optimizerError,
    firstCount,
    totalNodes,
    setOptimizerWarningOpen,
    handleNodeClick,
    handlePriorityChange,
    handleSave,
    handleOptimize,
    handleResetNode,
    handleResetAll,
  } = useStartingXi();

  if (pageLoading) {
    return <StartingXiLoadingState />;
  }

  if (pageError) {
    return (
      <StartingXiErrorState
        error={pageError}
        onNavigateBack={() => navigate("/squad")}
      />
    );
  }

  if (!tactic) {
    return null;
  }

  const positionLabel = selectedNode
    ? formatPosition(selectedNode.in_possession.resolved_position)
    : "";

  return (
    <div className="flex h-[calc(100vh-0px)] flex-col">
      <div className="flex shrink-0 items-center justify-between border-[#242928] border-b px-6 py-4">
        <div className="flex items-center gap-3">
          <button
            className="rounded-md p-1 text-[#849585] transition-colors hover:text-[#E1E3E1]"
            onClick={() => navigate("/squad")}
            type="button"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="font-semibold text-[#E1E3E1] text-[24px] leading-tight tracking-tight">
              Set Starting XI
            </h1>
            <p className="text-[#B9CBB9] text-sm">
              {tactic.name || "Untitled"} &middot; {totalNodes}{" "}
              {totalNodes === 1 ? "position" : "positions"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="rounded-md border border-[#242928] px-3 py-1.5 font-bold text-[#849585] text-xs uppercase tracking-widest transition-colors hover:text-[#E1E3E1]"
            onClick={handleResetAll}
            type="button"
          >
            Reset All
          </button>
          <button
            className="flex items-center gap-1.5 rounded-md bg-[#00FF88] px-4 py-2 font-bold text-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90 disabled:opacity-40"
            disabled={saveState === "saving"}
            onClick={handleSave}
            type="button"
          >
            <Save className="h-3.5 w-3.5" />
            {saveState === "saving" && "Saving\u2026"}
            {saveState === "saved" && "Saved"}
            {saveState === "idle" && "Save Lineup"}
            {saveState === "error" && "Save Lineup"}
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="flex w-146 shrink-0 flex-col border-[#242928] border-r p-4">
          <PitchMap
            handleNodeClick={handleNodeClick}
            nodePicks={nodePicks}
            nodes={tactic.nodes}
            selectedNodeId={selectedNodeId}
          />

          <div className="rounded-lg border border-[#242928] bg-[#191c1b] p-4">
            <span className="mb-3 block font-bold text-[#849585] text-[11px] uppercase tracking-widest">
              Summary
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded bg-[#0B0E0D] p-2.5 text-center">
                <span className="font-semibold text-[#00FF88] text-[20px] leading-tight">
                  {firstCount}
                </span>
                <span className="block text-[#849585] text-[10px] uppercase tracking-wider">
                  Starting XI
                </span>
              </div>
              <div className="rounded bg-[#0B0E0D] p-2.5 text-center">
                <span className="font-semibold text-[#E1E3E1] text-[20px] leading-tight">
                  {totalNodes}
                </span>
                <span className="block text-[#849585] text-[10px] uppercase tracking-wider">
                  Total Slots
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col p-4">
          <PlayerPanel
            handlePriorityChange={handlePriorityChange}
            handleResetNode={handleResetNode}
            nodePicks={nodePicks}
            playerData={playerData}
            positionLabel={positionLabel}
            selectedNodeId={selectedNodeId}
            tableError={tableError}
            tableFetchStatus={tableFetchStatus}
          />

          <div className="mt-auto shrink-0 border-[#242928] border-t pt-4">
            {optimizerError && (
              <div className="mb-3 rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-3">
                <p className="text-[#E1E3E1] text-xs">{optimizerError}</p>
              </div>
            )}
            <button
              className="flex w-full items-center justify-center gap-2 rounded-md border border-[#00FF88]/30 bg-[#00FF88]/10 px-4 py-2.5 font-bold text-[#00FF88] text-xs uppercase tracking-widest transition-colors hover:bg-[#00FF88]/20 disabled:opacity-50"
              disabled={optimizerLoading || !tactic}
              onClick={() => setOptimizerWarningOpen(true)}
              type="button"
            >
              {optimizerLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Optimizing…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Run Lineup Optimizer
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <OptimizerWarningModal
        onClose={() => setOptimizerWarningOpen(false)}
        onConfirm={handleOptimize}
        open={optimizerWarningOpen}
      />
    </div>
  );
}

export const Component = StartingXIPage;
