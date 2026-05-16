import { Copy, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { FormulaTextArea } from "@/features/custom-metrics";
import {
  deleteCustomMetric,
  getAvailableMetrics,
  getCustomMetrics,
  recomputeDerived,
  restorePresetMetrics,
  saveCustomMetric,
} from "@/lib/tauri";
import type { CustomMetric, MetricProvenance } from "@/lib/types";

const inputBaseClass =
  "rounded-md border border-[#242928] bg-[#1A1F1E] px-3 py-2 text-[#E1E3E1] text-sm outline-none transition-colors focus:border-[#00FF88]/50 w-full";

function ProvenanceBadge({
  provenance,
  source,
}: {
  provenance?: MetricProvenance;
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
  return null;
}

export function CustomMetricsPage() {
  const [metrics, setMetrics] = useState<CustomMetric[]>([]);
  const [availableMetrics, setAvailableMetrics] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeName, setActiveName] = useState<string | null>(null);
  const [activeProvenance, setActiveProvenance] =
    useState<MetricProvenance | null>(null);

  const [name, setName] = useState("");
  const [formula, setFormula] = useState("");
  const [formulaError, setFormulaError] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchedRef = useRef(false);

  useEffect(() => {
    if (fetchedRef.current) {
      return;
    }
    fetchedRef.current = true;

    Promise.all([getCustomMetrics(), getAvailableMetrics()])
      .then(([m, am]) => {
        setMetrics(m);
        setAvailableMetrics(am);
      })
      .catch((err) => setError(String(err)))
      .finally(() => setLoading(false));
  }, []);

  function handleSelectMetric(metric: CustomMetric) {
    setActiveName(metric.name);
    setActiveProvenance(metric.provenance ?? "user");
    setName(metric.name);
    setFormula(metric.formula);
    setFormulaError("");
  }

  function handleNew() {
    setActiveName(null);
    setActiveProvenance(null);
    setName("");
    setFormula("");
    setFormulaError("");
  }

  function handleDuplicate() {
    setActiveName(null);
    setActiveProvenance(null);
  }

  async function handleSave() {
    if (!(name.trim() && formula.trim())) {
      return;
    }

    setSaving(true);
    setError("");
    setFormulaError("");

    try {
      await saveCustomMetric({
        name: name.trim(),
        formula: formula.trim(),
        provenance: "user",
      });
      await recomputeDerived();
      const list = await getCustomMetrics();
      const updatedAvailable = await getAvailableMetrics();
      setMetrics(list);
      setAvailableMetrics(updatedAvailable);
      setActiveName(name.trim());
      setActiveProvenance("user");
    } catch (err) {
      const msg = String(err);
      if (msg.includes("Unknown metric")) {
        setFormulaError(msg);
      } else {
        setError(msg);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(targetName: string) {
    try {
      await deleteCustomMetric(targetName);
      await recomputeDerived();
      const list = await getCustomMetrics();
      const updatedAvailable = await getAvailableMetrics();
      setMetrics(list);
      setAvailableMetrics(updatedAvailable);
      if (activeName === targetName) {
        handleNew();
      }
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleRestorePresets() {
    try {
      const list = await restorePresetMetrics();
      await recomputeDerived();
      const updatedAvailable = await getAvailableMetrics();
      setMetrics(list);
      setAvailableMetrics(updatedAvailable);
    } catch (err) {
      setError(String(err));
    }
  }

  const isEditingExisting = activeName !== null;
  const isPreset = activeProvenance === "preset";
  const isReadonly = isPreset;
  const canSave =
    !isReadonly &&
    name.trim().length > 0 &&
    formula.trim().length > 0 &&
    !saving;

  const presetMetrics = metrics.filter((m) => m.provenance === "preset");
  const userMetrics = metrics.filter((m) => m.provenance !== "preset");

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-[#849585] text-sm">Loading...</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-[#242928] border-b px-8 py-5">
        <h1 className="font-semibold text-[#E1E3E1] text-lg">Custom Metrics</h1>
        <p className="mt-1 text-[#849585] text-xs">
          Create derived metrics using formulas for use in archetypes
        </p>
      </div>

      <div className="flex min-h-0 flex-1">
        <aside className="w-72 shrink-0 border-[#242928] border-r p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-[#849585] text-[10px] uppercase tracking-widest">
              Saved Metrics
            </h2>
            <button
              className="rounded-md bg-[#00FF88] px-3 py-1 font-bold text-[10px] text-black uppercase tracking-widest transition-opacity hover:opacity-90"
              onClick={handleNew}
              type="button"
            >
              New
            </button>
          </div>

          {presetMetrics.length > 0 && (
            <div className="mb-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-bold text-[#849585] text-[10px] uppercase tracking-widest">
                  Community
                </span>
                <button
                  className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[#849585] text-[10px] transition-colors hover:text-[#00FF88]"
                  onClick={handleRestorePresets}
                  title="Restore community metrics"
                  type="button"
                >
                  <RotateCcw className="size-3" />
                </button>
              </div>
              <div className="space-y-0.5">
                {presetMetrics.map((m) => (
                  <div className="group flex items-center" key={m.name}>
                    <button
                      className={`min-w-0 flex-1 rounded px-3 py-2 text-left text-sm transition-colors ${
                        activeName === m.name
                          ? "bg-[#00FF88]/10 text-[#00FF88]"
                          : "text-[#E1E3E1] hover:bg-[#00FF88]/5"
                      }`}
                      onClick={() => handleSelectMetric(m)}
                      type="button"
                    >
                      <span className="flex items-center truncate">
                        {m.name}
                        <ProvenanceBadge
                          provenance={m.provenance}
                          source={m.source}
                        />
                      </span>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="block truncate font-mono text-[#849585] text-[10px]">
                            {m.formula}
                          </span>
                        </TooltipTrigger>
                        <TooltipContent className="font-mono text-[11px]">
                          {m.formula}
                        </TooltipContent>
                      </Tooltip>
                    </button>
                    <button
                      className="shrink-0 rounded p-1.5 text-[#849585] opacity-0 transition-all hover:bg-[#FF4D4D]/10 hover:text-[#FF4D4D] group-hover:opacity-100"
                      onClick={() => handleDelete(m.name)}
                      title="Remove from my library"
                      type="button"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {userMetrics.length > 0 && (
            <div>
              <div className="mb-1.5">
                <span className="font-bold text-[#849585] text-[10px] uppercase tracking-widest">
                  Your Metrics
                </span>
              </div>
              <div className="space-y-0.5">
                {userMetrics.map((m) => (
                  <div className="group flex items-center" key={m.name}>
                    <button
                      className={`min-w-0 flex-1 rounded px-3 py-2 text-left text-sm transition-colors ${
                        activeName === m.name
                          ? "bg-[#00FF88]/10 text-[#00FF88]"
                          : "text-[#E1E3E1] hover:bg-[#00FF88]/5"
                      }`}
                      onClick={() => handleSelectMetric(m)}
                      type="button"
                    >
                      <span className="block truncate">{m.name}</span>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="block truncate font-mono text-[#849585] text-[10px]">
                            {m.formula}
                          </span>
                        </TooltipTrigger>
                        <TooltipContent className="font-mono text-[11px]">
                          {m.formula}
                        </TooltipContent>
                      </Tooltip>
                    </button>
                    <button
                      className="shrink-0 rounded p-1.5 text-[#849585] opacity-0 transition-all hover:bg-[#FF4D4D]/10 hover:text-[#FF4D4D] group-hover:opacity-100"
                      onClick={() => handleDelete(m.name)}
                      type="button"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {metrics.length === 0 && (
            <p className="text-[#849585] text-xs italic">
              No custom metrics yet
            </p>
          )}
        </aside>

        <main className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 px-4 py-3 text-[#FF4D4D] text-sm">
              {error}
            </div>
          )}

          {isPreset && (
            <div className="mb-4 flex items-center gap-3 rounded-md border border-[#849585]/20 bg-[#849585]/5 px-4 py-3">
              <span className="text-[#849585] text-sm">
                This is a community metric. Duplicate it to customize.
              </span>
              <button
                className="ml-auto flex shrink-0 items-center gap-1.5 rounded-md border border-[#00FF88]/30 bg-[#00FF88]/10 px-3 py-1.5 font-semibold text-[#00FF88] text-xs transition-colors hover:bg-[#00FF88]/20"
                onClick={handleDuplicate}
                type="button"
              >
                <Copy className="size-3" />
                Duplicate & Edit
              </button>
            </div>
          )}

          <div className="flex flex-col gap-5">
            <div>
              <label
                className="mb-1.5 block font-bold text-[#849585] text-[11px] uppercase tracking-widest"
                htmlFor="cm-name"
              >
                Name
              </label>
              <input
                className={inputBaseClass}
                disabled={saving || isEditingExisting}
                id="cm-name"
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Pressing Output"
                type="text"
                value={name}
              />
            </div>

            <div>
              <label
                className="mb-1.5 block font-bold text-[#849585] text-[11px] uppercase tracking-widest"
                htmlFor="cm-formula"
              >
                Formula
              </label>
              <FormulaTextArea
                availableMetrics={availableMetrics}
                disabled={isEditingExisting}
                error={formulaError}
                id="cm-formula"
                onChange={setFormula}
                value={formula}
              />
              <p className="mt-1.5 text-[#849585] text-[10px]">
                Type{" "}
                <code className="rounded bg-[#242928] px-1 py-0.5 font-mono">
                  @
                </code>{" "}
                to reference a metric. Supports{" "}
                <code className="rounded bg-[#242928] px-1 py-0.5 font-mono">
                  + - * / ( )
                </code>{" "}
                and numbers.
              </p>
            </div>

            <div className="flex items-center gap-3 border-[#242928] border-t pt-4">
              {!isReadonly && (
                <button
                  className="rounded-md bg-[#00FF88] px-5 py-2 font-bold text-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90 disabled:opacity-40"
                  disabled={!canSave}
                  onClick={handleSave}
                  type="button"
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              )}

              {isEditingExisting && !isPreset && (
                <button
                  className="rounded-md border border-[#242928] px-5 py-2 font-bold text-[#FF4D4D] text-xs uppercase tracking-widest transition-colors hover:bg-[#FF4D4D]/10"
                  onClick={() => activeName && handleDelete(activeName)}
                  type="button"
                >
                  <span className="flex items-center gap-1.5">
                    <Trash2 className="size-3" />
                    Delete
                  </span>
                </button>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export const Component = CustomMetricsPage;
