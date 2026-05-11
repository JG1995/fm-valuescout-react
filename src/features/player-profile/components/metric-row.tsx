import { metricDisplayName } from "@/features/player-profile/constants/metric-categories";
import {
  formatMetricValue,
  getMetricTier,
} from "@/features/scouting-view/utils/formatting";

interface MetricRowProps {
  allPct: number;
  metricKey: string;
  posPct?: number;
  rawValue: number;
}

const TIER_COLORS: Record<string, string> = {
  elite: "bg-[#FFD700]",
  high: "bg-[#00FF88]",
  mid: "bg-[#8E9593]",
  low: "bg-[#FF4D4D]",
};

const TIER_TEXT: Record<string, string> = {
  elite: "text-[#FFD700]",
  high: "text-[#00FF88]",
  mid: "text-[#8E9593]",
  low: "text-[#FF4D4D]",
};

export function MetricRow({
  metricKey,
  rawValue,
  allPct,
  posPct,
}: MetricRowProps) {
  const tier = getMetricTier(allPct);
  const barColor = TIER_COLORS[tier];
  const textColor = TIER_TEXT[tier];
  const barWidth = Math.round(allPct);

  return (
    <div className="flex items-center gap-3 rounded-md px-3 py-2 transition-colors hover:bg-[#1A1F1E]">
      <span className="w-36 shrink-0 text-[#B9CBB9] text-xs">
        {metricDisplayName(metricKey)}
      </span>

      <span className="w-20 shrink-0 text-right font-mono text-[#E1E3E1] text-xs">
        {formatMetricValue(rawValue, metricKey)}
      </span>

      <div className="flex flex-1 items-center gap-2">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#242928]">
          <div
            className={`h-full rounded-full ${barColor} transition-all`}
            style={{ width: `${barWidth}%` }}
          />
        </div>
        <span
          className={`w-8 text-right font-medium font-mono text-xs ${textColor}`}
        >
          {allPct.toFixed(0)}
        </span>
        {posPct !== undefined && (
          <span className="w-14 text-right font-mono text-[#849585] text-[11px]">
            {posPct.toFixed(0)}
          </span>
        )}
      </div>
    </div>
  );
}
