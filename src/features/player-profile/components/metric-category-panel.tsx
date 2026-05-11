import type { PlayerProfile } from "@/lib/types";
import { MetricRow } from "./metric-row";

interface MetricCategoryPanelProps {
  category: string;
  metrics: string[];
  profile: PlayerProfile;
  selectedPosition: string | null;
  showPositionPct: boolean;
}

export function MetricCategoryPanel({
  category,
  metrics,
  profile,
  showPositionPct,
  selectedPosition,
}: MetricCategoryPanelProps) {
  const pos = showPositionPct
    ? (selectedPosition ?? profile.positions_list[0])
    : null;

  return (
    <div className="rounded-lg border border-[#242928] bg-[#111413]">
      <div className="border-[#242928] border-b px-4 py-2.5">
        <h3 className="font-medium text-[#E1E3E1] text-sm">{category}</h3>
      </div>
      <div className="divide-y divide-[#242928]/50">
        {metrics.map((key) => {
          const rawVal = profile.raw_metrics[key];
          const allPct = profile.percentiles_all[key];
          if (rawVal === undefined || allPct === undefined) {
            return null;
          }
          const posPct = pos
            ? profile.percentiles_by_position[pos]?.[key]
            : undefined;
          return (
            <MetricRow
              allPct={allPct}
              key={key}
              metricKey={key}
              posPct={posPct}
              rawValue={rawVal}
            />
          );
        })}
      </div>
    </div>
  );
}
