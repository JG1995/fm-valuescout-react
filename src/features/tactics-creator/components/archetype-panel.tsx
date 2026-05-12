import { useMemo, useState } from "react";
import type { Archetype, FormationNode } from "@/lib/types";

interface ArchetypePanelProps {
  archetypes: Archetype[];
  onAssign: (nodeId: string, archetype: Archetype | null) => void;
  selectedNode: FormationNode | null;
  warning: boolean;
}

export function ArchetypePanel({
  selectedNode,
  archetypes,
  warning,
  onAssign,
}: ArchetypePanelProps) {
  const [activePhase, setActivePhase] = useState<
    "In-Possession" | "Out-of-Possession"
  >("In-Possession");

  const filteredArchetypes = useMemo(
    () => archetypes.filter((a) => a.phase === activePhase),
    [archetypes, activePhase]
  );

  const assignedRef = selectedNode?.assigned_archetype ?? null;

  if (!selectedNode) {
    return (
      <aside className="flex w-80 flex-shrink-0 flex-col overflow-hidden rounded-lg border border-[#242928] bg-[#111413]">
        <div className="flex flex-1 items-center justify-center p-6">
          <p className="text-center text-[#849585] text-[13px]">
            Select a player node on the pitch to assign an archetype.
          </p>
        </div>
      </aside>
    );
  }

  return (
    <aside className="flex w-80 flex-shrink-0 flex-col overflow-hidden rounded-lg border border-[#242928] bg-[#111413]">
      <div className="border-[#242928] border-b bg-[#1A1F1E] px-4 py-3">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              warning ? "bg-amber-500" : "bg-[#00FF88]"
            }`}
          />
          <h3 className="font-medium text-[#E1E3E1] text-[13px]">
            {selectedNode.resolved_position} Configuration
          </h3>
        </div>
        {warning && (
          <p className="mt-1 text-[11px] text-amber-500">
            Warning: assigned archetype may not be valid for this position.
          </p>
        )}
      </div>

      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="border-[#242928] border-b px-4 py-3">
          <span className="mb-2 block font-bold text-[#849585] text-[10px] uppercase tracking-widest">
            Tactical Phase
          </span>
          <div className="flex rounded border border-[#242928] bg-[#0B0E0D] p-0.5">
            {(["In-Possession", "Out-of-Possession"] as const).map((phase) => (
              <button
                className={`flex-1 rounded py-1.5 font-medium text-[12px] transition-all ${
                  activePhase === phase
                    ? "border border-[#00FF88]/20 bg-[#1A1F1E] text-[#00FF88] shadow-sm"
                    : "text-[#849585] hover:bg-[#1A1F1E]"
                }`}
                key={phase}
                onClick={() => setActivePhase(phase)}
                type="button"
              >
                {phase === "In-Possession"
                  ? "In Possession"
                  : "Out of Possession"}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {filteredArchetypes.length === 0 && (
            <p className="py-4 text-center text-[#849585] text-[13px]">
              No archetypes for {activePhase.toLowerCase()} in this position.
            </p>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              className={`flex cursor-pointer items-center gap-3 rounded p-3 transition-colors ${
                !assignedRef || assignedRef.phase !== activePhase
                  ? "border border-[#00FF88]/50 bg-[#1A1F1E]"
                  : "border border-[#242928] bg-transparent hover:bg-[#1A1F1E]"
              }`}
            >
              <input
                checked={!assignedRef || assignedRef.phase !== activePhase}
                className="accent-[#00FF88]"
                name={`archetype-${selectedNode.id}-${activePhase}`}
                onChange={() => onAssign(selectedNode.id, null)}
                type="radio"
              />
              <span className="text-[#849585] text-[13px]">None</span>
            </label>

            {filteredArchetypes.map((arch) => {
              const isSelected =
                assignedRef?.name === arch.name &&
                assignedRef?.phase === arch.phase;
              return (
                <label
                  className={`flex cursor-pointer items-center gap-3 rounded p-3 transition-colors ${
                    isSelected
                      ? "border border-[#00FF88]/50 bg-[#1A1F1E]"
                      : "border border-[#242928] bg-transparent hover:bg-[#1A1F1E]"
                  }`}
                  key={`${arch.name}-${arch.phase}`}
                >
                  <input
                    checked={isSelected}
                    className="accent-[#00FF88]"
                    name={`archetype-${selectedNode.id}-${activePhase}`}
                    onChange={() => onAssign(selectedNode.id, arch)}
                    type="radio"
                  />
                  <div className="flex flex-col">
                    <span
                      className={`font-medium text-[13px] ${
                        isSelected ? "text-[#E1E3E1]" : "text-[#849585]"
                      }`}
                    >
                      {arch.name}
                    </span>
                    <span className="text-[#849585]/70 text-[11px]">
                      {arch.metrics.length} metrics
                    </span>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
