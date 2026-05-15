import { Plus, RotateCcw } from "lucide-react";
import type { Archetype } from "@/lib/types";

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
      <span className="ml-1.5 inline-block rounded bg-[#00FF88]/15 px-1.5 py-0.5 font-semibold text-[#00FF88]/70 text-[9px] uppercase tracking-wider">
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

  return (
    <div className="flex h-full flex-col">
      <button
        className="mb-4 flex w-full items-center gap-2 rounded-md border border-[#242928] bg-[#1A1F1E] px-3 py-2.5 font-semibold text-[#00FF88] text-sm transition-colors hover:bg-[#242928]"
        onClick={onNew}
        type="button"
      >
        <Plus className="size-4" />
        New Archetype
      </button>

      {presets.length > 0 && (
        <div className="mb-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-bold text-[#849585] text-[10px] uppercase tracking-widest">
              Community
            </span>
            <button
              className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[#849585] text-[10px] transition-colors hover:text-[#00FF88]"
              onClick={onRestorePresets}
              title="Restore community presets"
              type="button"
            >
              <RotateCcw className="size-3" />
            </button>
          </div>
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
                  <div className="flex items-center">
                    <span className="truncate font-medium">{a.name}</span>
                    <ProvenanceBadge
                      provenance={a.provenance}
                      source={a.source}
                    />
                  </div>
                  <div className="mt-0.5 truncate text-[#849585] text-[11px]">
                    {formatPhase(a.phase)} &middot; {a.positions.join(", ")}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="mb-1.5">
        <span className="font-bold text-[#849585] text-[10px] uppercase tracking-widest">
          Your Archetypes
        </span>
      </div>

      {customs.length === 0 && presets.length === 0 && (
        <p className="py-8 text-center text-[#849585] text-sm">
          No custom archetypes yet
        </p>
      )}

      <div className="flex-1 space-y-0.5 overflow-y-auto">
        {customs.map((a) => {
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
                <ProvenanceBadge provenance={a.provenance} source={a.source} />
              </div>
              <div className="mt-0.5 truncate text-[#849585] text-[11px]">
                {formatPhase(a.phase)} &middot; {a.positions.join(", ")}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
