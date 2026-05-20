import { useCallback, useRef, useState } from "react";
import type { FormationNode } from "@/lib/types";
import { formatPosition } from "@/util";
import type { TacticalPhase } from "../hooks/use-tactics-editor";
import { resolveZone } from "../utils/zone-map";
import { PlayerNode } from "./player-node";
import { ZoneGridOverlay } from "./zone-grid-overlay";

interface PitchCanvasProps {
  activePhase: TacticalPhase;
  archetypeWarning: boolean;
  nodes: FormationNode[];
  onAddNode: (x: number, y: number) => void;
  onDeleteNode: (nodeId: string) => void;
  onPhaseChange: () => void;
  onPositionChange: (nodeId: string, x: number, y: number) => void;
  onSelectNode: (nodeId: string) => void;
  selectedNodeId: string | null;
}

function getPhasePosition(
  node: FormationNode,
  phase: TacticalPhase
): { x: number; y: number } {
  const pd =
    phase === "In-Possession" ? node.in_possession : node.out_of_possession;
  return { x: pd.x, y: pd.y };
}

function getOtherPhasePosition(
  node: FormationNode,
  phase: TacticalPhase
): { x: number; y: number } {
  const pd =
    phase === "In-Possession" ? node.out_of_possession : node.in_possession;
  return { x: pd.x, y: pd.y };
}

export function PitchCanvas({
  activePhase,
  nodes,
  selectedNodeId,
  archetypeWarning,
  onAddNode,
  onPhaseChange,
  onPositionChange,
  onSelectNode,
  onDeleteNode,
}: PitchCanvasProps) {
  const pitchRef = useRef<HTMLDivElement | null>(null);
  const [draggingZoneId, setDraggingZoneId] = useState<string | null>(null);

  const addNodeAtPosition = useCallback(
    (clientX: number, clientY: number) => {
      const el = pitchRef.current;
      if (!el) {
        return;
      }
      const rect = el.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * 100;
      const y = ((clientY - rect.top) / rect.height) * 100;
      const zone = resolveZone(x, y);
      onAddNode(zone.snapX, zone.snapY);
    },
    [onAddNode]
  );

  const handlePitchClick = useCallback(
    (e: React.MouseEvent) => {
      addNodeAtPosition(e.clientX, e.clientY);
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

  const handleDragStateChange = useCallback(
    (isDragging: boolean, zoneId: string | null) => {
      setDraggingZoneId(isDragging ? zoneId : null);
    },
    []
  );

  return (
    <section className="relative flex flex-1 flex-col overflow-hidden rounded-lg border border-[#242928] bg-[#111413]">
      <div className="absolute top-3 right-3 z-30 flex rounded border border-[#242928] bg-[#0B0E0D] p-0.5">
        {(["In-Possession", "Out-of-Possession"] as const).map((phase) => (
          <button
            className={`rounded px-3 py-1 font-medium text-[11px] transition-all ${
              activePhase === phase
                ? "border border-[#00FF88]/20 bg-[#1A1F1E] text-[#00FF88] shadow-sm"
                : "text-[#849585] hover:bg-[#1A1F1E]"
            }`}
            key={phase}
            onClick={(e) => {
              e.stopPropagation();
              onPhaseChange();
            }}
            type="button"
          >
            {phase === "In-Possession" ? "In Possession" : "Out of Possession"}
          </button>
        ))}
      </div>

      <button
        aria-label="Football pitch. Click to add a player node."
        className="flex flex-1 cursor-default items-center justify-center border-0 bg-[#0A1A0D] p-6"
        onClick={handlePitchClick}
        onKeyDown={handlePitchKeyDown}
        type="button"
      >
        <div
          className="relative aspect-[2/3] w-full max-w-xl border-2 border-[#242928]"
          ref={pitchRef}
        >
          <div className="pitch-markings pointer-events-none absolute inset-0">
            <div className="absolute top-1/2 left-0 h-px w-full bg-[#242928]" />
            <div className="absolute top-1/2 left-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#242928]" />
            <div className="absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#242928]" />
            <div className="absolute top-0 left-1/2 h-[22%] w-[55%] -translate-x-1/2 border-2 border-[#242928] border-t-0" />
            <div className="absolute bottom-0 left-1/2 h-[22%] w-[55%] -translate-x-1/2 border-2 border-[#242928] border-b-0" />
            <div className="absolute top-0 left-1/2 h-[10%] w-[28%] -translate-x-1/2 border-2 border-[#242928] border-t-0" />
            <div className="absolute bottom-0 left-1/2 h-[10%] w-[28%] -translate-x-1/2 border-2 border-[#242928] border-b-0" />
          </div>

          {draggingZoneId !== null && (
            <ZoneGridOverlay activeZoneId={draggingZoneId} />
          )}

          {nodes.map((node) => {
            const activePos = getPhasePosition(node, activePhase);
            const otherPos = getOtherPhasePosition(node, activePhase);
            const positionsDiffer =
              Math.abs(activePos.x - otherPos.x) > 0.5 ||
              Math.abs(activePos.y - otherPos.y) > 0.5;

            return (
              <div key={node.id}>
                {positionsDiffer && (
                  <>
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      height="100%"
                      preserveAspectRatio="none"
                      viewBox="0 0 100 100"
                      width="100%"
                    >
                      <title>Movement line</title>
                      <line
                        stroke="#849585"
                        strokeDasharray="1 0.75"
                        strokeOpacity={0.25}
                        strokeWidth={0.5}
                        vectorEffect="non-scaling-stroke"
                        x1={activePos.x}
                        x2={otherPos.x}
                        y1={activePos.y}
                        y2={otherPos.y}
                      />
                    </svg>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute flex h-6 w-6 items-center justify-center rounded-full border border-[#849585]/30 bg-[#1A1F1E]/30 text-[#849585]/40 text-[8px]"
                      style={{
                        left: `${otherPos.x}%`,
                        top: `${otherPos.y}%`,
                        transform: "translate(-50%, -50%)",
                        zIndex: 5,
                      }}
                    >
                      {activePhase === "In-Possession"
                        ? formatPosition(
                            node.out_of_possession.resolved_position
                          )
                        : formatPosition(node.in_possession.resolved_position)}
                    </span>
                  </>
                )}

                <PlayerNode
                  hasWarning={node.id === selectedNodeId && archetypeWarning}
                  isSelected={node.id === selectedNodeId}
                  key={node.id}
                  node={node}
                  onDelete={onDeleteNode}
                  onDragStateChange={handleDragStateChange}
                  onPositionChange={onPositionChange}
                  onSelect={onSelectNode}
                  phase={activePhase}
                  pitchElementRef={pitchRef}
                />
              </div>
            );
          })}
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
