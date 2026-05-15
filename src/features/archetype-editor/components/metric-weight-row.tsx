import { X } from "lucide-react";

export interface MetricWeightRowProps {
  metricName: string;
  onRemove?: () => void;
  onWeightChange: (weight: number) => void;
  readOnly?: boolean;
  totalWeight: number;
  weight: number;
}

function formatMetricName(name: string): string {
  return name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function MetricWeightRow({
  metricName,
  weight,
  totalWeight,
  onWeightChange,
  onRemove,
  readOnly,
}: MetricWeightRowProps) {
  const pct = totalWeight > 0 ? ((weight / totalWeight) * 100).toFixed(0) : "0";

  return (
    <div className="flex items-center gap-3 rounded-md border border-[#242928] bg-[#1A1F1E] px-3 py-2">
      <span className="min-w-0 flex-1 truncate text-[#E1E3E1] text-sm">
        {formatMetricName(metricName)}
      </span>
      <span className="w-10 text-right text-[#849585] text-xs tabular-nums">
        {pct}%
      </span>
      <input
        className="h-1 w-24 appearance-none rounded-full bg-[#242928] accent-[#00FF88]"
        disabled={readOnly}
        max={100}
        min={0}
        onChange={(e) => onWeightChange(Number(e.target.value))}
        step={1}
        type="range"
        value={weight}
      />
      <span className="w-12 text-right text-[#B9CBB9] text-xs tabular-nums">
        {weight}
      </span>
      {onRemove && !readOnly && (
        <button
          className="flex size-5 items-center justify-center rounded text-[#849585] transition-colors hover:bg-[#FF4D4D]/20 hover:text-[#FF4D4D]"
          onClick={onRemove}
          title="Remove metric"
          type="button"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
