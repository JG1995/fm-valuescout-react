import { ChevronDown, ChevronRight, Plus, RotateCcw } from "lucide-react";
import { useState } from "react";
import type { Archetype } from "@/lib/types";
import { formatPositions, loadCollapsed, saveCollapsed } from "@/util";

export interface ArchetypeListProps {
  activeKey: string | null;
  archetypes: Archetype[];
  onNew: () => void;
  onRestorePresets: () => void;
  onSelect: (archetype: Archetype) => void;
}

function makeKey(a: Archetype): string {
  return `${a.name}::${formatPhase(a.phase)}`;
}

function formatPhase(phase: string): string {
  if (phase === "Both") {
    return "IP & OOP";
  }
  return phase;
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
      <span className="ml-1.5 inline-block shrink-0 whitespace-nowrap rounded bg-[#00FF88]/15 px-1.5 py-0.5 font-semibold text-[#00FF88]/70 text-[9px] uppercase tracking-wider">
        {label}
      </span>
    );
  }
  if (provenance === "user") {
    return (
      <span className="ml-1.5 inline-block rounded bg-[#849585]/15 px-1.5 py-0.5 font-semibold text-[#849585] text-[9px] uppercase tracking-wider">
        Custom
      </span>
    );
  }
  return null;
}

export function ArchetypeList({
  archetypes,
  activeKey,
  onSelect,
  onNew,
  onRestorePresets,
}: ArchetypeListProps) {
  const presets = archetypes.filter((a) => a.provenance === "preset");
  const customs = archetypes.filter((a) => a.provenance === "user");
  const [collapsed, setCollapsed] = useState<Set<string>>(() =>
    loadCollapsed("archetype-list")
  );

  function toggleCollapse(cat: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) {
        next.delete(cat);
      } else {
        next.add(cat);
      }
      saveCollapsed("archetype-list", next);
      return next;
    });
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold text-[#849585] text-[10px] uppercase tracking-widest">
          Archetypes
        </h2>
        <button
          className="rounded-md bg-[#00FF88] px-2 py-2 font-bold text-[10px] text-black uppercase tracking-widest transition-opacity hover:opacity-90"
          onClick={onNew}
          type="button"
        >
          <Plus className="size-3" />
        </button>
      </div>

      {presets.length > 0 && (
        <div className="mb-3">
          <div className="mb-1.5 flex items-center justify-between">
            <button
              className="flex items-center gap-1"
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
            <button
              className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[#849585] text-[10px] transition-colors hover:text-[#00FF88]"
              onClick={onRestorePresets}
              title="Restore community presets"
              type="button"
            >
              <RotateCcw className="size-3" />
            </button>
          </div>
          {!collapsed.has("Community") && (
            <div className="space-y-0.5">
              {presets.map((a) => {
                const key = makeKey(a);
                const active = key === activeKey;
                return (
                  <button
                    className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors ${
                      active
                        ? "border border-[#00FF88]/30 bg-[#00FF88]/10 text-[#00FF88]"
                        : "border border-transparent text-[#E1E3E1] hover:bg-[#1A1F1E]"
                    }`}
                    key={key}
                    onClick={() => onSelect(a)}
                    type="button"
                  >
                    <div className="flex items-center justify-between">
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {a.name}
                      </span>
                      <ProvenanceBadge
                        provenance={a.provenance}
                        source={a.source}
                      />
                    </div>
                    <div className="mt-0.5 truncate text-[#849585] text-[11px]">
                      {formatPhase(a.phase)} &middot;{" "}
                      {formatPositions(a.positions)}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="mb-1.5">
        <button
          className="flex items-center gap-1"
          onClick={() => toggleCollapse("Your Archetypes")}
          type="button"
        >
          {collapsed.has("Your Archetypes") ? (
            <ChevronRight className="size-3.5 text-[#849585]" />
          ) : (
            <ChevronDown className="size-3.5 text-[#849585]" />
          )}
          <span className="font-bold text-[#849585] text-[10px] uppercase tracking-widest">
            Your Archetypes
          </span>
        </button>
      </div>

      {!collapsed.has("Your Archetypes") &&
        customs.length === 0 &&
        presets.length === 0 && (
          <p className="py-8 text-center text-[#849585] text-sm">
            No custom archetypes yet
          </p>
        )}

      <div className="flex-1 space-y-0.5 overflow-y-auto">
        {!collapsed.has("Your Archetypes") &&
          customs.map((a) => {
            const key = makeKey(a);
            const active = key === activeKey;
            return (
              <button
                className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors ${
                  active
                    ? "border border-[#00FF88]/30 bg-[#00FF88]/10 text-[#00FF88]"
                    : "border border-transparent text-[#E1E3E1] hover:bg-[#1A1F1E]"
                }`}
                key={key}
                onClick={() => onSelect(a)}
                type="button"
              >
                <div className="flex items-center">
                  <span className="truncate font-medium">{a.name}</span>
                  <ProvenanceBadge
                    provenance={a.provenance}
                    source={a.source}
                  />
                </div>
                <div className="mt-0.5 truncate text-[#849585] text-[11px]">
                  {formatPhase(a.phase)} &middot; {formatPositions(a.positions)}
                </div>
              </button>
            );
          })}
      </div>
    </div>
  );
}
