import type { PlayerProfile } from "@/lib/types";
import { MetricRow } from "./metric-row";

interface MetricCategoryPanelProps {
  category: string;
  metrics: string[];
  mode: "all" | "position";
  profile: PlayerProfile;
  selectedPosition: string | null;
}

export function MetricCategoryPanel({
  category,
  metrics,
  mode,
  profile,
  selectedPosition,
}: MetricCategoryPanelProps) {
  const pctSource =
    mode === "position"
      ? profile.percentiles_by_position[
          selectedPosition ?? profile.positions_list[0] ?? ""
        ]
      : undefined;

  return (
    <div className="rounded-lg border border-[#242928] bg-[#111413]">
      <div className="flex items-center border-[#242928] border-b px-4 py-2">
        <span className="flex-1 font-medium text-[#849585] text-[11px] uppercase tracking-wider">
          {category}
        </span>
        <span className="min-w-[4rem] text-center font-medium text-[#849585] text-[11px] uppercase tracking-wider">
          Raw
        </span>
        <span className="min-w-[3rem] text-center font-medium text-[#849585] text-[11px] uppercase tracking-wider">
          Pct
        </span>
      </div>
      <div className="divide-y divide-[#242928]/50">
        {metrics.map((key) => {
          const rawVal = profile.raw_metrics[key];
          if (rawVal === undefined) {
            return null;
          }

          const modePct =
            mode === "position" && pctSource
              ? pctSource[key]
              : profile.percentiles_all[key];

          if (modePct === undefined) {
            return null;
          }

          return (
            <MetricRow
              key={key}
              metricKey={key}
              pctValue={modePct}
              rawValue={rawVal}
            />
          );
        })}
      </div>
    </div>
  );
}
