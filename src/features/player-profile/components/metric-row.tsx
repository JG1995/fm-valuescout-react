import {
  METRIC_LABEL_CLASS,
  metricDisplayName,
} from "@/features/player-profile/constants/metric-categories";
import {
  formatMetricValue,
  getMetricTier,
} from "@/features/scouting-view/utils/formatting";

interface MetricRowProps {
  metricKey: string;
  pctValue: number;
  rawValue: number;
}

export function MetricRow({ metricKey, rawValue, pctValue }: MetricRowProps) {
  const tier = getMetricTier(pctValue);
  const styles: Record<string, string> = {
    elite: "bg-[#FFD700]/10 text-[#FFD700]",
    high: "bg-[#00FF88]/10 text-[#00FF88]",
    mid: "bg-[#8E9593]/10 text-[#8E9593]",
    low: "bg-[#FF4D4D]/10 text-[#FF4D4D]",
  };
  const cellClass = styles[tier];

  return (
    <div className="flex items-center gap-3 rounded-md px-3 py-2 transition-colors hover:bg-[#1A1F1E]">
      <span className={`${METRIC_LABEL_CLASS} text-[#B9CBB9] text-xs`}>
        {metricDisplayName(metricKey)}
      </span>

      <span
        className={`inline-block min-w-[4rem] rounded px-2 py-1 text-center font-bold text-xs leading-none ${cellClass}`}
      >
        {formatMetricValue(rawValue, metricKey)}
      </span>

      <span
        className={`inline-block min-w-[3rem] rounded px-2 py-1 text-center font-bold text-xs leading-none ${cellClass}`}
      >
        {pctValue.toFixed(0)}
      </span>

      <div className="h-6 w-px bg-[#242928]" />

      <span className="inline-block min-w-[4rem] rounded px-2 py-1 text-center font-bold text-[#4A5A4A] text-xs leading-none">
        —
      </span>

      <span className="inline-block min-w-[3rem] rounded px-2 py-1 text-center font-bold text-[#4A5A4A] text-xs leading-none">
        —
      </span>
    </div>
  );
}
