import { AlertCircle, Loader2, Trash2, User } from "lucide-react";
import type { NodePicks, PlayerRow } from "@/lib/types";
import { PlayerRowView } from "./player-row-view";

interface PlayerPanelProps {
  handlePriorityChange: (player: PlayerRow, priorityValue: string) => void;
  handleResetNode: () => void;
  nodePicks: Record<string, NodePicks>;
  playerData: PlayerRow[];
  positionLabel: string;
  selectedNodeId: string | null;
  tableError: string;
  tableFetchStatus: string;
}

export function PlayerPanel({
  handlePriorityChange,
  handleResetNode,
  nodePicks,
  playerData,
  positionLabel,
  selectedNodeId,
  tableError,
  tableFetchStatus,
}: PlayerPanelProps) {
  if (!selectedNodeId) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <User className="h-10 w-10 text-[#849585]" />
        <p className="text-[#B9CBB9] text-sm">
          Click a position on the pitch to view eligible players.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-semibold text-[#E1E3E1] text-[16px] leading-tight tracking-tight">
            {positionLabel}
          </h2>
          <p className="text-[#849585] text-xs">
            {tableFetchStatus === "results"
              ? `${playerData.length} ${playerData.length === 1 ? "player" : "players"} eligible`
              : ""}
          </p>
        </div>
        <button
          className="flex items-center gap-1 rounded-md p-1.5 text-[#849585] text-xs transition-colors hover:text-[#E1E3E1]"
          onClick={handleResetNode}
          type="button"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear picks
        </button>
      </div>

      {tableFetchStatus === "loading" && (
        <div className="flex flex-1 items-center justify-center gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-[#00FF88]" />
          <span className="text-[#B9CBB9] text-sm">Loading players…</span>
        </div>
      )}

      {tableFetchStatus === "error" && (
        <div className="flex flex-1 items-start pt-8">
          <div className="rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4">
            <p className="text-[#E1E3E1] text-sm">{tableError}</p>
          </div>
        </div>
      )}

      {tableFetchStatus === "no-data" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-3">
          <AlertCircle className="h-8 w-8 text-[#849585]" />
          <p className="text-[#B9CBB9] text-sm">
            {tableError || `No squad players eligible for ${positionLabel}.`}
          </p>
        </div>
      )}

      {tableFetchStatus === "results" && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="overflow-auto rounded-lg border border-[#242928]">
            <table className="w-full">
              <thead>
                <tr className="sticky top-0 border-[#242928] border-b bg-[#191c1b]">
                  <th className="px-4 py-3 text-left font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                    Player
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                    Age
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                    Club
                  </th>
                  <th className="px-4 py-3 text-right font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                    Quality
                  </th>
                  <th className="px-4 py-3 text-center font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                    Priority
                  </th>
                </tr>
              </thead>
              <tbody>
                {playerData.map((row) => (
                  <PlayerRowView
                    key={row.uid}
                    onPriorityChange={handlePriorityChange}
                    picks={
                      selectedNodeId ? nodePicks[selectedNodeId] : undefined
                    }
                    row={row}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
