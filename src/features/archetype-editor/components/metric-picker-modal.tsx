import { Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

export interface MetricPickerModalProps {
  allMetrics: string[];
  onAdd: (metricNames: string[]) => void;
  onClose: () => void;
  open: boolean;
  selectedMetrics: string[];
}

export function MetricPickerModal({
  open,
  onClose,
  allMetrics,
  selectedMetrics,
  onAdd,
}: MetricPickerModalProps) {
  const [search, setSearch] = useState("");
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setSearch("");
      setChecked(new Set());
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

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

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    const selected = new Set(selectedMetrics);
    return allMetrics.filter(
      (m) => !selected.has(m) && m.toLowerCase().includes(q)
    );
  }, [allMetrics, selectedMetrics, search]);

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
      <div className="flex max-h-[70vh] w-[480px] flex-col rounded-lg border border-[#242928] bg-[#0B0E0D] p-6 shadow-2xl">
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
          {filtered.length === 0 && (
            <p className="py-8 text-center text-[#849585] text-sm">
              {search
                ? "No metrics match your search"
                : "All metrics already selected"}
            </p>
          )}
          {filtered.map((metric) => {
            const id = `metric-${metric}`;
            const isChecked = checked.has(metric);
            return (
              <label
                className="flex cursor-pointer items-center gap-2.5 rounded px-2 py-1.5 text-[#E1E3E1] text-sm transition-colors hover:bg-[#1A1F1E]"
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
              </label>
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
            Add Selected ({checked.size})
          </button>
        </div>
      </div>
    </div>
  );
}
