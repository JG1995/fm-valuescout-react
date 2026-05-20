import { ChevronDown, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import type { Archetype, FormationNode } from "@/lib/types";
import { formatPosition, loadCollapsed, saveCollapsed } from "@/util";
import type { TacticalPhase } from "../hooks/use-tactics-editor";

interface ArchetypePanelProps {
  activePhase: TacticalPhase;
  archetypes: Archetype[];
  onAssign: (nodeId: string, archetype: Archetype | null) => void;
  selectedNode: FormationNode | null;
  warning: boolean;
}

function getPhaseData(node: FormationNode, phase: TacticalPhase) {
  return phase === "In-Possession"
    ? node.in_possession
    : node.out_of_possession;
}

function ProvenanceBadge({
  provenance,
  source,
}: {
  provenance: Archetype["provenance"];
  source?: string | null;
}) {
  if (provenance === "preset") {
    const label = source ?? "Preset";
    return (
      <span className="ml-1 inline-block shrink-0 whitespace-nowrap rounded bg-[#00FF88]/15 px-1 py-0.5 font-semibold text-[#00FF88]/70 text-[9px] uppercase tracking-wider">
        {label}
      </span>
    );
  }
  if (provenance === "user") {
    return (
      <span className="ml-1 inline-block rounded bg-[#849585]/15 px-1 py-0.5 font-semibold text-[#849585] text-[9px] uppercase tracking-wider">
        Custom
      </span>
    );
  }
  return null;
}

export function ArchetypePanel({
  activePhase,
  selectedNode,
  archetypes,
  warning,
  onAssign,
}: ArchetypePanelProps) {
  const filteredArchetypes = useMemo(
    () =>
      archetypes.filter((a) => a.phase === activePhase || a.phase === "Both"),
    [archetypes, activePhase]
  );

  const presetArchetypes = useMemo(
    () => filteredArchetypes.filter((a) => a.provenance === "preset"),
    [filteredArchetypes]
  );

  const builtinArchetypes = useMemo(
    () => filteredArchetypes.filter((a) => a.provenance === "builtin"),
    [filteredArchetypes]
  );

  const userArchetypes = useMemo(
    () => filteredArchetypes.filter((a) => a.provenance === "user"),
    [filteredArchetypes]
  );

  const [collapsed, setCollapsed] = useState<Set<string>>(() =>
    loadCollapsed("archetype-panel")
  );

  function toggleCollapse(cat: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) {
        next.delete(cat);
      } else {
        next.add(cat);
      }
      saveCollapsed("archetype-panel", next);
      return next;
    });
  }

  const phaseData = selectedNode
    ? getPhaseData(selectedNode, activePhase)
    : null;

  const assignedRef = phaseData?.assigned_archetype ?? null;
  const resolvedPosition = phaseData?.resolved_position ?? "";

  if (!selectedNode) {
    return (
      <aside className="flex w-[22rem] flex-shrink-0 flex-col overflow-hidden rounded-lg border border-[#242928] bg-[#111413]">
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
            {formatPosition(resolvedPosition)} Configuration
          </h3>
        </div>
        {warning && (
          <p className="mt-1 text-[11px] text-amber-500">
            Warning: assigned archetype may not be valid for this position.
          </p>
        )}
        <p className="mt-3 text-[#849585] text-[10px] uppercase tracking-widest">
          Assigning for{" "}
          <span className="text-[#00FF88]">
            {activePhase === "In-Possession"
              ? "In Possession"
              : "Out of Possession"}
          </span>
        </p>
      </div>

      <div className="flex flex-1 flex-col overflow-hidden">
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

            {presetArchetypes.length > 0 && (
              <>
                <button
                  className="flex items-center gap-1 pt-2 pb-1"
                  onClick={() => toggleCollapse("Community")}
                  type="button"
                >
                  {collapsed.has("Community") ? (
                    <ChevronRight className="size-3.5 text-[#849585]" />
                  ) : (
                    <ChevronDown className="size-3.5 text-[#849585]" />
                  )}
                  <span className="font-bold text-[#849585] text-[10px] uppercase tracking-widest">
                    Community
                  </span>
                </button>
                {!collapsed.has("Community") &&
                  presetArchetypes.map((arch) => {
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
                        <div className="flex min-w-0 flex-col">
                          <span
                            className={`font-medium text-[13px] ${
                              isSelected ? "text-[#E1E3E1]" : "text-[#849585]"
                            }`}
                          >
                            <span className="flex items-center justify-between">
                              <span className="min-w-0 flex-1 truncate">
                                {arch.name}
                              </span>
                              <ProvenanceBadge
                                provenance={arch.provenance}
                                source={arch.source}
                              />
                            </span>
                          </span>
                          <span className="text-[#849585]/70 text-[11px]">
                            {arch.metrics.length} metrics
                          </span>
                        </div>
                      </label>
                    );
                  })}
              </>
            )}

            {builtinArchetypes.length > 0 && (
              <>
                <button
                  className="flex items-center gap-1 pt-2 pb-1"
                  onClick={() => toggleCollapse("Default")}
                  type="button"
                >
                  {collapsed.has("Default") ? (
                    <ChevronRight className="size-3.5 text-[#849585]" />
                  ) : (
                    <ChevronDown className="size-3.5 text-[#849585]" />
                  )}
                  <span className="font-bold text-[#849585] text-[10px] uppercase tracking-widest">
                    Default
                  </span>
                </button>
                {!collapsed.has("Default") &&
                  builtinArchetypes.map((arch) => {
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
                        <div className="flex min-w-0 flex-col">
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
              </>
            )}

            {userArchetypes.length > 0 && (
              <>
                <button
                  className="flex items-center gap-1 pt-2 pb-1"
                  onClick={() => toggleCollapse("Custom")}
                  type="button"
                >
                  {collapsed.has("Custom") ? (
                    <ChevronRight className="size-3.5 text-[#849585]" />
                  ) : (
                    <ChevronDown className="size-3.5 text-[#849585]" />
                  )}
                  <span className="font-bold text-[#849585] text-[10px] uppercase tracking-widest">
                    Custom
                  </span>
                </button>
                {!collapsed.has("Custom") &&
                  userArchetypes.map((arch) => {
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
                        <div className="flex min-w-0 flex-col">
                          <span
                            className={`font-medium text-[13px] ${
                              isSelected ? "text-[#E1E3E1]" : "text-[#849585]"
                            }`}
                          >
                            <span className="flex items-center justify-between">
                              <span className="min-w-0 flex-1 truncate">
                                {arch.name}
                              </span>
                              <ProvenanceBadge
                                provenance={arch.provenance}
                                source={arch.source}
                              />
                            </span>
                          </span>
                          <span className="text-[#849585]/70 text-[11px]">
                            {arch.metrics.length} metrics
                          </span>
                        </div>
                      </label>
                    );
                  })}
              </>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
