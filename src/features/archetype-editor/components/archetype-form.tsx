import { Copy, Plus } from "lucide-react";
import { PositionPitch } from "@/features/scouting-view/components/position-pitch";
import type { Archetype } from "@/lib/types";
import type { BuilderFormData, BuilderPhase } from "../types";
import { MetricWeightRow } from "./metric-weight-row";

const PHASES: BuilderPhase[] = ["In-Possession", "Out-of-Possession", "Both"];

const PHASE_LABELS: Record<BuilderPhase, string> = {
  "In-Possession": "In-Possession",
  "Out-of-Possession": "Out-of-Possession",
  Both: "Both",
};

const inputBaseClass =
  "rounded-md border border-[#242928] bg-[#1A1F1E] px-3 py-2 text-[#E1E3E1] text-sm outline-none transition-colors focus:border-[#00FF88]/50 w-full";

export interface ArchetypeFormProps {
  editingId: string | null;
  editingProvenance: Archetype["provenance"] | null;
  form: BuilderFormData;
  onAddMetric: () => void;
  onChange: (form: BuilderFormData) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onSave: () => void;
  saving: boolean;
  totalWeight: number;
}

export function ArchetypeForm({
  form,
  onChange,
  totalWeight,
  editingId,
  editingProvenance,
  saving,
  onSave,
  onDelete,
  onDuplicate,
  onAddMetric,
}: ArchetypeFormProps) {
  const isPreset = editingProvenance === "preset";
  const isBuiltin = editingProvenance === "builtin";
  const isReadonly = isPreset || isBuiltin;

  const hasName = form.name.trim().length > 0;
  const hasPhase = form.phase !== "";
  const hasPositions = form.positions.length > 0;
  const hasMetrics = form.metrics.length > 0;
  const canSave =
    !isReadonly && hasName && hasPhase && hasPositions && hasMetrics && !saving;
  let saveLabel = "Save";
  if (saving) {
    saveLabel = "Saving...";
  } else if (editingId) {
    saveLabel = "Update";
  }

  function update<K extends keyof BuilderFormData>(
    key: K,
    value: BuilderFormData[K]
  ) {
    onChange({ ...form, [key]: value });
  }

  function handleMetricWeight(index: number, weight: number) {
    const metrics = [...form.metrics];
    metrics[index] = { ...metrics[index], weight };
    onChange({ ...form, metrics });
  }

  function handleRemoveMetric(index: number) {
    onChange({
      ...form,
      metrics: form.metrics.filter((_, i) => i !== index),
    });
  }

  return (
    <div className="flex h-full flex-col gap-5">
      {isReadonly && (
        <div className="flex items-center gap-3 rounded-md border border-[#849585]/20 bg-[#849585]/5 px-4 py-3">
          <span className="text-[#849585] text-sm">
            {isPreset
              ? "This is a community preset. Duplicate it to customize."
              : "Built-in archetypes cannot be edited."}
          </span>
          {isPreset && (
            <button
              className="ml-auto flex shrink-0 items-center gap-1.5 rounded-md border border-[#00FF88]/30 bg-[#00FF88]/10 px-3 py-1.5 font-semibold text-[#00FF88] text-xs transition-colors hover:bg-[#00FF88]/20"
              onClick={onDuplicate}
              type="button"
            >
              <Copy className="size-3" />
              Duplicate & Edit
            </button>
          )}
        </div>
      )}

      <div>
        <label
          className="mb-1.5 block font-bold text-[#849585] text-[11px] uppercase tracking-widest"
          htmlFor="arch-name"
        >
          Name
        </label>
        <input
          className={inputBaseClass}
          disabled={isReadonly}
          id="arch-name"
          onChange={(e) => update("name", e.target.value)}
          placeholder="e.g. Deep-Lying Forward"
          type="text"
          value={form.name}
        />
      </div>

      <div>
        <span className="mb-1.5 block font-bold text-[#849585] text-[11px] uppercase tracking-widest">
          Phase
        </span>
        <div className="flex gap-2">
          {PHASES.map((p) => {
            const active = form.phase === p;
            return (
              <button
                className={`rounded-md border px-4 py-2 font-semibold text-sm transition-colors ${
                  active
                    ? "border-[#00FF88] bg-[#00FF88]/10 text-[#00FF88]"
                    : "border-[#242928] bg-[#1A1F1E] text-[#849585] hover:text-[#E1E3E1]"
                } ${isReadonly ? "pointer-events-none" : ""}`}
                key={p}
                onClick={() => update("phase", p)}
                type="button"
              >
                {PHASE_LABELS[p]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-6">
        <div className="flex w-72 shrink-0 flex-col">
          <span className="mb-1.5 block font-bold text-[#849585] text-[11px] uppercase tracking-widest">
            Eligible Positions
            {form.positions.length > 0 && (
              <span className="ml-2 font-normal text-[#849585]/60">
                ({form.positions.length})
              </span>
            )}
          </span>
          <PositionPitch
            disabled={isReadonly}
            onTogglePosition={(pos) => {
              if (isReadonly) {
                return;
              }
              if (form.positions.includes(pos)) {
                update(
                  "positions",
                  form.positions.filter((p) => p !== pos)
                );
              } else {
                update("positions", [...form.positions, pos]);
              }
            }}
            selectedPositions={form.positions}
          />
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <span className="mb-1.5 block font-bold text-[#849585] text-[11px] uppercase tracking-widest">
            Metrics
            {form.metrics.length > 0 && (
              <span className="ml-2 font-normal text-[#849585]/60">
                ({form.metrics.length})
              </span>
            )}
          </span>

          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="space-y-1.5">
              {form.metrics.map((m, i) => (
                <MetricWeightRow
                  key={m.metric_name}
                  metricName={m.metric_name}
                  onRemove={
                    isReadonly ? undefined : () => handleRemoveMetric(i)
                  }
                  onWeightChange={(w) => handleMetricWeight(i, w)}
                  readOnly={isReadonly}
                  totalWeight={totalWeight}
                  weight={m.weight}
                />
              ))}
            </div>

            {form.metrics.length === 0 && (
              <p className="py-8 text-center text-[#849585] text-sm">
                No metrics selected yet
              </p>
            )}
          </div>

          {!isReadonly && (
            <button
              className="mt-3 flex w-full shrink-0 items-center justify-center gap-1.5 rounded-md border border-[#242928] border-dashed px-3 py-2.5 text-[#849585] text-sm transition-colors hover:border-[#00FF88]/30 hover:text-[#00FF88]"
              onClick={onAddMetric}
              type="button"
            >
              <Plus className="size-4" />
              Add Metric
            </button>
          )}

          <div className="flex shrink-0 items-center gap-3 border-[#242928] border-t pt-4">
            {!isReadonly && (
              <button
                className="rounded-md bg-[#00FF88] px-5 py-2 font-bold text-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90 disabled:opacity-40"
                disabled={!canSave}
                onClick={onSave}
                type="button"
              >
                {saveLabel}
              </button>
            )}

            {editingId && !isBuiltin && (
              <button
                className="rounded-md border border-[#242928] px-5 py-2 font-bold text-[#FF4D4D] text-xs uppercase tracking-widest transition-colors hover:bg-[#FF4D4D]/10"
                onClick={onDelete}
                type="button"
              >
                {isPreset ? "Remove" : "Delete"}
              </button>
            )}

            {editingId && !isReadonly && (
              <button
                className="ml-auto rounded-md px-3 py-2 text-[#849585] text-xs transition-colors hover:text-[#E1E3E1]"
                onClick={() => {
                  onChange({
                    name: "",
                    phase: "",
                    positions: [],
                    metrics: [],
                  });
                }}
                type="button"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
