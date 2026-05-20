import { useCallback } from "react";
import type { ArchetypeRef, FormationNode } from "@/lib/types";
import { formatPosition } from "@/util";
import { useNodeDrag } from "../hooks/use-node-drag";
import type { TacticalPhase } from "../hooks/use-tactics-editor";

interface PlayerNodeProps {
  hasWarning: boolean;
  isSelected: boolean;
  node: FormationNode;
  onDelete: (nodeId: string) => void;
  onDragStateChange?: (
    isDragging: boolean,
    activeZoneId: string | null
  ) => void;
  onPositionChange: (nodeId: string, x: number, y: number) => void;
  onSelect: (nodeId: string) => void;
  phase: TacticalPhase;
  pitchElementRef: React.RefObject<HTMLElement | null>;
}

function borderClass(isSelected: boolean, hasWarning: boolean): string {
  if (isSelected) {
    return "border-[#00FF88] bg-[#00FF88]/10 shadow-[0_0_15px_rgba(0,255,136,0.2)]";
  }
  if (hasWarning) {
    return "border-amber-500 bg-amber-500/10";
  }
  return "border-[#242928] bg-[#1A1F1E] hover:border-[#849585]";
}

function zIndex(isDragging: boolean, isSelected: boolean): number {
  if (isDragging) {
    return 50;
  }
  if (isSelected) {
    return 40;
  }
  return 10;
}

export function PlayerNode({
  node,
  isSelected,
  hasWarning,
  phase,
  pitchElementRef,
  onPositionChange,
  onDragStateChange,
  onSelect,
  onDelete,
}: PlayerNodeProps) {
  const { onPointerDown, isDragging } = useNodeDrag({
    nodeId: node.id,
    pitchElementRef,
    onPositionChange,
    onDragStateChange,
  });

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      onDelete(node.id);
    },
    [node.id, onDelete]
  );

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onSelect(node.id);
    },
    [node.id, onSelect]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        e.stopPropagation();
        onSelect(node.id);
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        onDelete(node.id);
      }
    },
    [node.id, onSelect, onDelete]
  );

  const phaseData =
    phase === "In-Possession" ? node.in_possession : node.out_of_possession;
  const assignedArchetype: ArchetypeRef | null = phaseData.assigned_archetype;

  return (
    <button
      aria-label={`Player node at ${formatPosition(phaseData.resolved_position)}`}
      className={`absolute flex h-10 w-10 cursor-grab items-center justify-center rounded-full border-2 transition-colors active:cursor-grabbing ${borderClass(isSelected, hasWarning)}`}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      onKeyDown={handleKeyDown}
      onPointerDown={onPointerDown}
      style={{
        left: `${phaseData.x}%`,
        top: `${phaseData.y}%`,
        transform: "translate(-50%, -50%)",
        zIndex: zIndex(isDragging, isSelected),
        touchAction: "none",
      }}
      type="button"
    >
      <span className="select-none font-bold text-[#E1E3E1] text-[11px]">
        {formatPosition(phaseData.resolved_position)}
      </span>

      {assignedArchetype && (
        <span
          className={`absolute -top-1 -right-1 h-3 w-3 rounded-full border border-[#242928] ${
            hasWarning ? "bg-amber-500" : "bg-[#00FF88]"
          }`}
          title={
            hasWarning
              ? `Warning: ${assignedArchetype.name} not valid for ${formatPosition(phaseData.resolved_position)}`
              : assignedArchetype.name
          }
        />
      )}
    </button>
  );
}
