import {
  ChevronDown,
  ChevronRight,
  Copy,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { loadCollapsed, saveCollapsed } from "@/util";
import { inputBaseClass } from "../constants";
import { useCustomMetricsEditor } from "../hooks/use-custom-metrics-editor";
import { FormulaTextArea } from "./formula-text-area";
import { ProvenanceBadge } from "./provenance-badge";

export function CustomMetricsEditor() {
  const {
    loading,
    error,
    activeName,
    name,
    formula,
    formulaError,
    saving,
    availableMetrics,
    handleSelectMetric,
    handleNew,
    handleDuplicate,
    handleSave,
    handleDelete,
    handleRestorePresets,
    isEditingExisting,
    isPreset,
    isReadonly,
    canSave,
    presetMetrics,
    userMetrics,
    metrics,
    setName,
    setFormula,
  } = useCustomMetricsEditor();

  const [collapsed, setCollapsed] = useState<Set<string>>(() =>
    loadCollapsed("custom-metrics")
  );

  function toggleCollapse(cat: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) {
        next.delete(cat);
      } else {
        next.add(cat);
      }
      saveCollapsed("custom-metrics", next);
      return next;
    });
  }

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
        <aside className="w-[22rem] shrink-0 border-[#242928] border-r p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-[#849585] text-[10px] uppercase tracking-widest">
              Saved Metrics
            </h2>
            <button
              className="rounded-md bg-[#00FF88] px-2 py-2 font-bold text-[10px] text-black uppercase tracking-widest transition-opacity hover:opacity-90"
              onClick={handleNew}
              type="button"
            >
              <Plus className="size-3" />
            </button>
          </div>

          {presetMetrics.length > 0 && (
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
                  onClick={handleRestorePresets}
                  title="Restore community metrics"
                  type="button"
                >
                  <RotateCcw className="size-3" />
                </button>
              </div>
              {!collapsed.has("Community") && (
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
                        <span className="flex items-center justify-between">
                          <span className="min-w-0 flex-1 truncate">
                            {m.name}
                          </span>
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
              )}
            </div>
          )}

          {userMetrics.length > 0 && (
            <div>
              <div className="mb-1.5">
                <button
                  className="flex items-center gap-1"
                  onClick={() => toggleCollapse("Your Metrics")}
                  type="button"
                >
                  {collapsed.has("Your Metrics") ? (
                    <ChevronRight className="size-3.5 text-[#849585]" />
                  ) : (
                    <ChevronDown className="size-3.5 text-[#849585]" />
                  )}
                  <span className="font-bold text-[#849585] text-[10px] uppercase tracking-widest">
                    Your Metrics
                  </span>
                </button>
              </div>
              {!collapsed.has("Your Metrics") && (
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
              )}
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
