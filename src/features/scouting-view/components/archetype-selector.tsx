import { ChevronDown } from "lucide-react";
import type { ArchetypeOption } from "@/features/scouting-view/types";

interface GroupedOptions {
  builtin: ArchetypeOption[];
  preset: ArchetypeOption[];
  user: ArchetypeOption[];
}

function groupByProvenance(options: ArchetypeOption[]): GroupedOptions {
  const builtin: ArchetypeOption[] = [];
  const preset: ArchetypeOption[] = [];
  const user: ArchetypeOption[] = [];
  for (const o of options) {
    if (o.provenance === "preset") {
      preset.push(o);
    } else if (o.provenance === "user") {
      user.push(o);
    } else {
      builtin.push(o);
    }
  }
  return { builtin, preset, user };
}

function renderGroupedOptions(grouped: GroupedOptions): React.ReactNode[] {
  const elements: React.ReactNode[] = [];
  let idx = 0;
  if (grouped.preset.length > 0) {
    elements.push(
      <optgroup key="preset" label="Community">
        {grouped.preset.map((o) => {
          const i = idx++;
          return (
            <option key={`${o.name}-${o.phase}-p`} value={i}>
              {o.source ? `${o.label} [${o.source}]` : o.label}
            </option>
          );
        })}
      </optgroup>
    );
  }
  if (grouped.builtin.length > 0) {
    elements.push(
      <optgroup key="builtin" label="Default">
        {grouped.builtin.map((o) => {
          const i = idx++;
          return (
            <option key={`${o.name}-${o.phase}-b`} value={i}>
              {o.label}
            </option>
          );
        })}
      </optgroup>
    );
  }
  if (grouped.user.length > 0) {
    elements.push(
      <optgroup key="user" label="Custom">
        {grouped.user.map((o) => {
          const i = idx++;
          return (
            <option key={`${o.name}-${o.phase}-u`} value={i}>
              {o.label}
            </option>
          );
        })}
      </optgroup>
    );
  }
  return elements;
}

export interface ArchetypeSelectorProps {
  comparisonPool: string;
  disabled: boolean;
  ipOptions: ArchetypeOption[];
  onComparisonPoolToggle: () => void;
  onIPChange: (option: ArchetypeOption | null) => void;
  onOPChange: (option: ArchetypeOption | null) => void;
  onRequireAllPositionsToggle: () => void;
  onWeightChange: (weight: number) => void;
  opOptions: ArchetypeOption[];
  requireAllPositions: boolean;
  selectedIP: ArchetypeOption | null;
  selectedOP: ArchetypeOption | null;
  weight: number;
}

export function ArchetypeSelector({
  ipOptions,
  selectedIP,
  onIPChange,
  opOptions,
  selectedOP,
  onOPChange,
  weight,
  onWeightChange,
  comparisonPool,
  onComparisonPoolToggle,
  requireAllPositions,
  onRequireAllPositionsToggle,
  disabled,
}: ArchetypeSelectorProps) {
  const selectClass =
    "rounded-md border border-[#242928] bg-[#1A1F1E] px-3 py-2 text-[#E1E3E1] text-sm outline-none transition-colors focus:border-[#00FF88]/50 appearance-none w-full pr-8";

  const ipGrouped = groupByProvenance(ipOptions);
  const opGrouped = groupByProvenance(opOptions);

  return (
    <div className="mt-6 flex flex-wrap items-end gap-3">
      <div className="relative w-56">
        <label
          className="block pb-1 font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest"
          htmlFor="ip-archetype-select"
        >
          In-Possession
        </label>
        <select
          className={selectClass}
          disabled={ipOptions.length === 0}
          id="ip-archetype-select"
          onChange={(e) => {
            const idx = Number(e.target.value);
            onIPChange(ipOptions[idx] ?? null);
          }}
          value={
            selectedIP
              ? ipOptions.findIndex(
                  (o) =>
                    o.name === selectedIP.name && o.phase === selectedIP.phase
                )
              : ""
          }
        >
          <option value="">Select archetype</option>
          {renderGroupedOptions(ipGrouped)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 bottom-2.5 h-4 w-4 -translate-y-1/2 text-[#849585]" />
      </div>

      <div className="relative w-56">
        <label
          className="block pb-1 font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest"
          htmlFor="op-archetype-select"
        >
          Out-of-Possession
        </label>
        <select
          className={selectClass}
          disabled={opOptions.length === 0}
          id="op-archetype-select"
          onChange={(e) => {
            const idx = Number(e.target.value);
            onOPChange(opOptions[idx] ?? null);
          }}
          value={
            selectedOP
              ? opOptions.findIndex(
                  (o) =>
                    o.name === selectedOP.name && o.phase === selectedOP.phase
                )
              : ""
          }
        >
          <option value="">Select archetype</option>
          {renderGroupedOptions(opGrouped)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 bottom-2.5 h-4 w-4 -translate-y-1/2 text-[#849585]" />
      </div>

      <div className="flex flex-col gap-1">
        <span className="block pb-1 font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest">
          Weight
        </span>
        <div className="flex h-7 w-44 items-center gap-2">
          <span className="shrink-0 text-[#849585] text-[10px] uppercase leading-none tracking-wider">
            IP
          </span>
          <input
            className="h-1 w-full cursor-pointer appearance-none rounded-full bg-[#242928] accent-[#00FF88]"
            max="100"
            min="0"
            onChange={(e) => onWeightChange(Number(e.target.value))}
            type="range"
            value={weight}
          />
          <span className="shrink-0 text-[#849585] text-[10px] uppercase leading-none tracking-wider">
            OP
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <span className="font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest">
          Positions
        </span>
        <button
          aria-checked={requireAllPositions}
          className="relative h-7 w-44 rounded-full bg-[#1A1F1E] ring-1 ring-[#242928]"
          disabled={disabled}
          onClick={onRequireAllPositionsToggle}
          role="switch"
          type="button"
        >
          <span
            className={`absolute top-1 h-5 w-20 rounded-full bg-[#00FF88] transition-all duration-200 ${
              requireAllPositions ? "left-[calc(100%-84px)]" : "left-1"
            }`}
          />
          <span className="absolute inset-0 flex items-center justify-between px-3 font-semibold text-[11px] uppercase tracking-wide">
            <span
              className={requireAllPositions ? "text-[#849585]" : "text-black"}
            >
              Any
            </span>
            <span
              className={requireAllPositions ? "text-black" : "text-[#849585]"}
            >
              All
            </span>
          </span>
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <span className="font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest">
          Compare vs
        </span>
        <button
          aria-checked={comparisonPool === "position"}
          className="relative h-7 w-44 rounded-full bg-[#1A1F1E] ring-1 ring-[#242928]"
          disabled={disabled}
          onClick={onComparisonPoolToggle}
          role="switch"
          type="button"
        >
          <span
            className={`absolute top-1 h-5 w-20 rounded-full bg-[#00FF88] transition-all duration-200 ${
              comparisonPool === "position"
                ? "left-1"
                : "left-[calc(100%-84px)]"
            }`}
          />
          <span className="absolute inset-0 flex items-center justify-between px-3 font-semibold text-[11px] uppercase tracking-wide">
            <span
              className={
                comparisonPool === "position" ? "text-black" : "text-[#849585]"
              }
            >
              Position
            </span>
            <span
              className={
                comparisonPool === "all" ? "text-black" : "text-[#849585]"
              }
            >
              All
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
