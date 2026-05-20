import type { FormationNode, NodePicks } from "@/lib/types";
import { formatPosition } from "@/util";
import { surname } from "../utils/lineup-picks";

interface PitchMapProps {
  handleNodeClick: (nodeId: string) => void;
  nodePicks: Record<string, NodePicks>;
  nodes: FormationNode[];
  selectedNodeId: string | null;
}

export function PitchMap({
  handleNodeClick,
  nodePicks,
  nodes,
  selectedNodeId,
}: PitchMapProps) {
  return (
    <div className="relative mb-4 aspect-[3/4] w-full overflow-hidden rounded-lg border border-[#242928] bg-[#0B0E0D]">
      <div className="absolute top-0 right-0 bottom-0 left-0 rounded border-2 border-[#242928] opacity-50" />

      <div
        className="absolute top-1/2 left-0 h-px w-full bg-[#242928] opacity-50"
        style={{ transform: "translateY(-0.5px)" }}
      />

      <div
        className="absolute top-1/2 left-1/2 h-16 w-16 rounded-full border-2 border-[#242928] opacity-50"
        style={{ transform: "translate(-50%, -50%)" }}
      />

      <div
        className="absolute top-0 left-1/2 h-12 w-24 border-2 border-[#242928] border-t-0 opacity-50"
        style={{ transform: "translateX(-50%)" }}
      />

      <div
        className="absolute bottom-0 left-1/2 h-12 w-24 border-2 border-[#242928] border-b-0 opacity-50"
        style={{ transform: "translateX(-50%)" }}
      />

      {nodes.map((node, idx) => {
        const x = node.in_possession.x;
        const y = node.in_possession.y;
        const isActive = node.id === selectedNodeId;
        const picks = nodePicks[node.id];

        return (
          <button
            className="absolute flex cursor-pointer flex-col items-center"
            key={node.id}
            onClick={() => handleNodeClick(node.id)}
            style={{
              left: `${x}%`,
              top: `${y}%`,
              transform: "translate(-50%, -50%)",
            }}
            type="button"
          >
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-full border-2 font-bold text-xs ${
                isActive
                  ? "border-[#00FF88] bg-[#00FF88] text-black shadow-[0_0_14px_rgba(0,255,136,0.4)]"
                  : "border-[#242928] bg-[#191c1b] text-[#849585] hover:border-[#00FF88]/40 hover:text-[#E1E3E1]"
              }`}
            >
              {idx + 1}
            </div>
            <span
              className={`mt-0.5 font-bold text-[11px] uppercase tracking-widest ${
                isActive ? "text-[#00FF88]" : "text-[#849585]"
              }`}
            >
              {formatPosition(node.in_possession.resolved_position)}
            </span>
            {picks?.first && (
              <span className="mt-0.5 max-w-[112px] truncate font-medium text-[#00FF88] text-[11px]">
                {surname(picks.first.name)}
              </span>
            )}
            {picks?.second && (
              <span className="max-w-[112px] truncate text-[#849585] text-[10px]">
                {surname(picks.second.name)}
              </span>
            )}
            {picks?.third && (
              <span className="max-w-[112px] truncate text-[#849585] text-[9px] opacity-70">
                {surname(picks.third.name)}
              </span>
            )}
            {picks?.fourth && (
              <span className="max-w-[112px] truncate text-[#849585] text-[9px] opacity-50">
                {surname(picks.fourth.name)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
