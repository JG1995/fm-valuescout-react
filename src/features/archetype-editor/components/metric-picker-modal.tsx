import { ChevronDown, ChevronRight, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ALL_CATEGORIES, getCategoryForMetric } from "@/lib/metric-categories";

export interface MetricPickerModalProps {
  allMetrics: string[];
  onAdd: (metricNames: string[]) => void;
  onClose: () => void;
  open: boolean;
  selectedMetrics: string[];
  showSelected?: boolean;
}

export function MetricPickerModal({
  open,
  onClose,
  allMetrics,
  selectedMetrics,
  onAdd,
  showSelected = false,
}: MetricPickerModalProps) {
  const [search, setSearch] = useState("");
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setSearch("");
      setChecked(showSelected ? new Set(selectedMetrics) : new Set());
      setCollapsed(new Set());
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open, showSelected, selectedMetrics]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  const selectedSet = useMemo(
    () => new Set(selectedMetrics),
    [selectedMetrics]
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return allMetrics.filter((m) => {
      if (!showSelected && selectedSet.has(m)) {
        return false;
      }
      return m.toLowerCase().includes(q);
    });
  }, [allMetrics, selectedSet, search, showSelected]);

  const grouped = useMemo(() => {
    const groups: Record<string, string[]> = {};
    const uncategorized: string[] = [];
    for (const cat of ALL_CATEGORIES) {
      groups[cat] = [];
    }
    for (const m of filtered) {
      const cat = getCategoryForMetric(m);
      if (cat) {
        groups[cat].push(m);
      } else {
        uncategorized.push(m);
      }
    }
    const result: [string, string[]][] = [];
    for (const cat of ALL_CATEGORIES) {
      if (groups[cat].length > 0) {
        result.push([cat, groups[cat]]);
      }
    }
    if (uncategorized.length > 0) {
      result.push(["Other", uncategorized]);
    }
    return result;
  }, [filtered]);

  function toggle(metric: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(metric)) {
        next.delete(metric);
      } else {
        next.add(metric);
      }
      return next;
    });
  }

  function toggleCollapse(cat: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) {
        next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
  }

  function selectAllIn(_cat: string, metrics: string[]) {
    setChecked((prev) => {
      const next = new Set(prev);
      for (const m of metrics) {
        next.add(m);
      }
      return next;
    });
  }

  function selectNoneIn(_cat: string, metrics: string[]) {
    setChecked((prev) => {
      const next = new Set(prev);
      for (const m of metrics) {
        next.delete(m);
      }
      return next;
    });
  }

  function handleAdd() {
    if (checked.size === 0) {
      return;
    }
    onAdd([...checked]);
    onClose();
  }

  if (!open) {
    return null;
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: backdrop layer
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: backdrop layer
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[75vh] w-[540px] flex-col rounded-lg border border-[#242928] bg-[#0B0E0D] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-bold text-[#E1E3E1] text-sm uppercase tracking-widest">
            Select Metrics
          </h2>
          <button
            className="flex size-6 items-center justify-center rounded text-[#849585] hover:text-[#E1E3E1]"
            onClick={onClose}
            type="button"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="relative mb-3">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-[#849585]" />
          <input
            className="w-full rounded-md border border-[#242928] bg-[#1A1F1E] py-2 pr-3 pl-9 text-[#E1E3E1] text-sm outline-none placeholder:text-[#849585] focus:border-[#00FF88]/50"
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search metrics..."
            ref={inputRef}
            type="text"
            value={search}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {grouped.length === 0 && (
            <p className="py-8 text-center text-[#849585] text-sm">
              {search ? "No metrics match your search" : "No metrics available"}
            </p>
          )}
          {grouped.map(([cat, metrics]) => {
            const isCollapsed = collapsed.has(cat);
            const catSelectedCount = metrics.filter((m) =>
              checked.has(m)
            ).length;
            const allSelected = catSelectedCount === metrics.length;
            const noneSelected = catSelectedCount === 0;
            const catId = `cat-${cat.replace(/\s+/g, "-")}`;
            return (
              <div className="mb-1" key={cat}>
                <div className="flex items-center gap-1 rounded px-1 py-1">
                  <button
                    aria-label={isCollapsed ? "Expand" : "Collapse"}
                    className="flex size-5 items-center justify-center rounded text-[#849585] hover:text-[#E1E3E1]"
                    onClick={() => toggleCollapse(cat)}
                    type="button"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="size-3.5" />
                    ) : (
                      <ChevronDown className="size-3.5" />
                    )}
                  </button>
                  <label
                    className="flex-1 cursor-pointer font-bold text-[#849585] text-[11px] uppercase tracking-widest"
                    htmlFor={catId}
                  >
                    {cat}
                    <span className="ml-2 font-normal text-[#849585]/60 normal-case">
                      ({catSelectedCount}/{metrics.length})
                    </span>
                  </label>
                  <button
                    className={`rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wider transition-colors ${
                      allSelected
                        ? "text-[#00FF88]/40"
                        : "text-[#00FF88] hover:bg-[#00FF88]/10"
                    }`}
                    disabled={allSelected}
                    onClick={() => selectAllIn(cat, metrics)}
                    type="button"
                  >
                    All
                  </button>
                  <button
                    className={`rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wider transition-colors ${
                      noneSelected
                        ? "text-[#849585]/40"
                        : "text-[#849585] hover:bg-[#849585]/10"
                    }`}
                    disabled={noneSelected}
                    onClick={() => selectNoneIn(cat, metrics)}
                    type="button"
                  >
                    None
                  </button>
                </div>
                {!isCollapsed && (
                  <div className="ml-1">
                    {metrics.map((metric) => {
                      const id = `metric-${metric}`;
                      const isChecked = checked.has(metric);
                      const isAlreadySelected =
                        showSelected && selectedSet.has(metric);
                      return (
                        <label
                          className={`flex cursor-pointer items-center gap-2.5 rounded px-2 py-1 text-sm transition-colors hover:bg-[#1A1F1E] ${
                            isChecked ? "text-[#E1E3E1]" : "text-[#849585]"
                          } ${isAlreadySelected && !isChecked ? "line-through opacity-50" : ""}`}
                          htmlFor={id}
                          key={metric}
                        >
                          <input
                            checked={isChecked}
                            className="size-4 accent-[#00FF88]"
                            id={id}
                            onChange={() => toggle(metric)}
                            type="checkbox"
                          />
                          <span>
                            {metric
                              .replace(/_/g, " ")
                              .replace(/\b\w/g, (c) => c.toUpperCase())}
                          </span>
                          {isAlreadySelected && (
                            <span className="ml-auto text-[#00FF88]/60 text-[10px]">
                              default
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex justify-end gap-2 border-[#242928] border-t pt-4">
          <button
            className="rounded-md border border-[#242928] px-4 py-2 font-bold text-[#849585] text-xs uppercase tracking-widest transition-colors hover:text-[#E1E3E1]"
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="rounded-md bg-[#00FF88] px-4 py-2 font-bold text-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90 disabled:opacity-40"
            disabled={checked.size === 0}
            onClick={handleAdd}
            type="button"
          >
            {showSelected
              ? `Save (${checked.size} selected)`
              : `Add Selected (${checked.size})`}
          </button>
        </div>
      </div>
    </div>
  );
}
