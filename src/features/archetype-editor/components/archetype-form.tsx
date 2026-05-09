import { Plus } from "lucide-react";
import type { BuilderFormData, BuilderPhase } from "../types";
import { MetricWeightRow } from "./metric-weight-row";

const POSITION_GROUP_ORDER = [
  "Goalkeeper",
  "Central Defender",
  "Full Back",
  "Wing Back",
  "Defensive Midfielder",
  "Central Midfielder",
  "Attacking Midfielder",
  "Wide Midfielder",
  "Winger",
  "Striker",
];

const PHASES: BuilderPhase[] = ["In-Possession", "Out-of-Possession"];

const inputBaseClass =
  "rounded-md border border-[#242928] bg-[#1A1F1E] px-3 py-2 text-[#E1E3E1] text-sm outline-none transition-colors focus:border-[#00FF88]/50 w-full";

export interface ArchetypeFormProps {
  editingId: string | null;
  form: BuilderFormData;
  onAddMetric: () => void;
  onChange: (form: BuilderFormData) => void;
  onDelete: () => void;
  onSave: () => void;
  saving: boolean;
  totalWeight: number;
}

export function ArchetypeForm({
  form,
  onChange,
  totalWeight,
  editingId,
  saving,
  onSave,
  onDelete,
  onAddMetric,
}: ArchetypeFormProps) {
  const hasName = form.name.trim().length > 0;
  const hasPhase = form.phase !== "";
  const hasGroup = form.positionGroup !== "";
  const hasMetrics = form.metrics.length > 0;
  const canSave = hasName && hasPhase && hasGroup && hasMetrics && !saving;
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
      <div>
        <label
          className="mb-1.5 block font-bold text-[#849585] text-[11px] uppercase tracking-widest"
          htmlFor="arch-name"
        >
          Name
        </label>
        <input
          className={inputBaseClass}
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
                }`}
                key={p}
                onClick={() => update("phase", p)}
                type="button"
              >
                {p === "In-Possession" ? "In-Possession" : "Out-of-Possession"}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label
          className="mb-1.5 block font-bold text-[#849585] text-[11px] uppercase tracking-widest"
          htmlFor="arch-position-group"
        >
          Position Group
        </label>
        <div className="relative">
          <select
            className={`${inputBaseClass} appearance-none pr-8`}
            id="arch-position-group"
            onChange={(e) => update("positionGroup", e.target.value)}
            value={form.positionGroup}
          >
            <option value="">Select group</option>
            {POSITION_GROUP_ORDER.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        <span className="mb-1.5 block font-bold text-[#849585] text-[11px] uppercase tracking-widest">
          Metrics
          {form.metrics.length > 0 && (
            <span className="ml-2 font-normal text-[#849585]/60">
              ({form.metrics.length})
            </span>
          )}
        </span>

        <div className="space-y-1.5">
          {form.metrics.map((m, i) => (
            <MetricWeightRow
              key={m.metric_name}
              metricName={m.metric_name}
              onRemove={() => handleRemoveMetric(i)}
              onWeightChange={(w) => handleMetricWeight(i, w)}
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

        <button
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-md border border-[#242928] border-dashed px-3 py-2.5 text-[#849585] text-sm transition-colors hover:border-[#00FF88]/30 hover:text-[#00FF88]"
          onClick={onAddMetric}
          type="button"
        >
          <Plus className="size-4" />
          Add Metric
        </button>
      </div>

      <div className="flex items-center gap-3 border-[#242928] border-t pt-4">
        <button
          className="rounded-md bg-[#00FF88] px-5 py-2 font-bold text-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90 disabled:opacity-40"
          disabled={!canSave}
          onClick={onSave}
          type="button"
        >
          {saveLabel}
        </button>

        {editingId && (
          <button
            className="rounded-md border border-[#242928] px-5 py-2 font-bold text-[#FF4D4D] text-xs uppercase tracking-widest transition-colors hover:bg-[#FF4D4D]/10"
            onClick={onDelete}
            type="button"
          >
            Delete
          </button>
        )}

        {editingId && (
          <button
            className="ml-auto rounded-md px-3 py-2 text-[#849585] text-xs transition-colors hover:text-[#E1E3E1]"
            onClick={() => {
              onChange({
                name: "",
                phase: "",
                positionGroup: "",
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
  );
}
