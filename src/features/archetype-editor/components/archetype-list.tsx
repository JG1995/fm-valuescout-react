import { Plus } from "lucide-react";
import type { Archetype } from "@/lib/types";

export interface ArchetypeListProps {
  activeKey: string | null;
  archetypes: Archetype[];
  onNew: () => void;
  onSelect: (archetype: Archetype) => void;
}

function makeKey(a: Archetype): string {
  return `${a.name}::${a.phase}::${a.position_group}`;
}

export function ArchetypeList({
  archetypes,
  activeKey,
  onSelect,
  onNew,
}: ArchetypeListProps) {
  const customs = archetypes.filter((a) => a.is_custom);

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

      {customs.length === 0 && (
        <p className="py-8 text-center text-[#849585] text-sm">
          No custom archetypes yet
        </p>
      )}

      <div className="flex-1 space-y-1 overflow-y-auto">
        {customs.map((a) => {
          const key = makeKey(a);
          const active = key === activeKey;
          return (
            <button
              className={`w-full rounded-md px-3 py-2.5 text-left text-sm transition-colors ${
                active
                  ? "border border-[#00FF88]/30 bg-[#00FF88]/10 text-[#00FF88]"
                  : "border border-transparent text-[#E1E3E1] hover:bg-[#1A1F1E]"
              }`}
              key={key}
              onClick={() => onSelect(a)}
              type="button"
            >
              <div className="truncate font-medium">{a.name}</div>
              <div className="mt-0.5 truncate text-[#849585] text-[11px]">
                {a.phase} &middot; {a.position_group}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
