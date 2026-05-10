export interface MetricAutocompleteProps {
  metrics: string[];
  onSelect: (metric: string) => void;
  partial: string;
}

export function MetricAutocomplete({
  metrics,
  partial,
  onSelect,
}: MetricAutocompleteProps) {
  const lower = partial.toLowerCase();

  const filtered = metrics
    .filter((m) => m.toLowerCase().includes(lower))
    .slice(0, 8);

  if (filtered.length === 0) {
    return null;
  }

  return (
    <div className="absolute left-0 z-50 max-h-48 w-72 overflow-y-auto rounded-md border border-[#242928] bg-[#1A1F1E] shadow-lg">
      {filtered.map((metric) => {
        const matchIdx = metric.toLowerCase().indexOf(lower);
        const before = metric.slice(0, matchIdx);
        const match = metric.slice(matchIdx, matchIdx + partial.length);
        const after = metric.slice(matchIdx + partial.length);

        return (
          <button
            className="w-full px-3 py-1.5 text-left text-sm transition-colors hover:bg-[#00FF88]/10"
            key={metric}
            onClick={() => onSelect(metric)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                onSelect(metric);
              }
            }}
            type="button"
          >
            <span className="text-[#E1E3E1]">{before}</span>
            <span className="font-semibold text-[#00FF88]">{match}</span>
            <span className="text-[#E1E3E1]">{after}</span>
          </button>
        );
      })}
    </div>
  );
}
