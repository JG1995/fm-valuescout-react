import { useCallback, useRef } from "react";
import type { FormationNode } from "@/lib/types";
import { PlayerNode } from "./player-node";

interface PitchCanvasProps {
  archetypeWarning: boolean;
  nodes: FormationNode[];
  onAddNode: (x: number, y: number) => void;
  onDeleteNode: (nodeId: string) => void;
  onPositionChange: (nodeId: string, x: number, y: number) => void;
  onSelectNode: (nodeId: string) => void;
  selectedNodeId: string | null;
}

export function PitchCanvas({
  nodes,
  selectedNodeId,
  archetypeWarning,
  onAddNode,
  onPositionChange,
  onSelectNode,
  onDeleteNode,
}: PitchCanvasProps) {
  const pitchRef = useRef<HTMLButtonElement | null>(null);

  const addNodeAtPosition = useCallback(
    (clientX: number, clientY: number) => {
      const el = pitchRef.current;
      if (!el) {
        return;
      }
      const rect = el.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * 100;
      const y = ((clientY - rect.top) / rect.height) * 100;
      onAddNode(x, y);
    },
    [onAddNode]
  );

  const handlePitchClick = useCallback(
    (e: React.MouseEvent) => {
      if (
        e.target === e.currentTarget ||
        (e.target as HTMLElement).closest(".pitch-markings")
      ) {
        addNodeAtPosition(e.clientX, e.clientY);
      }
    },
    [addNodeAtPosition]
  );

  const handlePitchKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        const el = pitchRef.current;
        if (!el) {
          return;
        }
        const rect = el.getBoundingClientRect();
        addNodeAtPosition(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2
        );
      }
    },
    [addNodeAtPosition]
  );

  return (
    <section className="relative flex flex-1 flex-col overflow-hidden rounded-lg border border-[#242928] bg-[#111413]">
      <button
        aria-label="Football pitch. Click to add a player node."
        className="flex flex-1 cursor-default items-center justify-center border-0 bg-[#0A1A0D] p-6"
        onClick={handlePitchClick}
        onKeyDown={handlePitchKeyDown}
        ref={pitchRef}
        type="button"
      >
        <div className="relative aspect-[2/3] w-full max-w-xl border-2 border-[#242928]">
          <div className="pitch-markings pointer-events-none absolute inset-0">
            <div className="absolute top-1/2 left-0 h-px w-full bg-[#242928]" />
            <div className="absolute top-1/2 left-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#242928]" />
            <div className="absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#242928]" />
            <div className="absolute top-0 left-1/2 h-[22%] w-[55%] -translate-x-1/2 border-2 border-[#242928] border-t-0" />
            <div className="absolute bottom-0 left-1/2 h-[22%] w-[55%] -translate-x-1/2 border-2 border-[#242928] border-b-0" />
            <div className="absolute top-0 left-1/2 h-[10%] w-[28%] -translate-x-1/2 border-2 border-[#242928] border-t-0" />
            <div className="absolute bottom-0 left-1/2 h-[10%] w-[28%] -translate-x-1/2 border-2 border-[#242928] border-b-0" />
          </div>

          {nodes.map((node) => (
            <PlayerNode
              hasWarning={node.id === selectedNodeId && archetypeWarning}
              isSelected={node.id === selectedNodeId}
              key={node.id}
              node={node}
              onDelete={onDeleteNode}
              onPositionChange={onPositionChange}
              onSelect={onSelectNode}
              pitchElementRef={pitchRef}
            />
          ))}
        </div>
      </button>

      <div className="border-[#242928] border-t bg-[#1A1F1E] px-4 py-1.5">
        <p className="text-[#849585] text-[10px]">
          Click pitch to add a player &middot; Drag nodes to reposition &middot;
          Right-click to remove
        </p>
      </div>
    </section>
  );
}
