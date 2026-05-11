import { METRIC_LABEL_CLASS } from "@/features/player-profile/constants/metric-categories";
import type { PlayerProfile } from "@/lib/types";
import { CombinedMetricRow } from "./combined-metric-row";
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

  const getPct = (key: string) =>
    mode === "position" && pctSource
      ? pctSource[key]
      : profile.percentiles_all[key];

  const metricsSet = new Set(metrics);

  return (
    <div className="w-max rounded-lg border border-[#242928] bg-[#111413]">
      <div className="flex items-start gap-3 border-[#242928] border-b px-3 pt-2 pb-1.5">
        <div className={`${METRIC_LABEL_CLASS} flex flex-col text-xs`}>
          <div className="text-[11px] leading-none">&nbsp;</div>
          <span className="font-medium text-[#849585] text-[11px] uppercase tracking-wider">
            {category}
          </span>
        </div>

        <div className="flex flex-col items-center gap-0">
          <span className="text-center font-medium text-[#849585] text-[11px] uppercase leading-none tracking-wider">
            Total
          </span>
          <div className="flex items-center gap-3">
            <span className="inline-block min-w-[4rem] rounded px-2 py-1 text-center font-bold text-[#849585] text-xs uppercase leading-none tracking-wider">
              Raw
            </span>
            <span className="inline-block min-w-[3rem] rounded px-2 py-1 text-center font-bold text-[#849585] text-xs uppercase leading-none tracking-wider">
              Pct
            </span>
          </div>
        </div>

        <div className="w-px self-stretch bg-[#242928]" />

        <div className="flex flex-col items-center gap-0">
          <span className="text-center font-medium text-[#849585] text-[11px] uppercase leading-none tracking-wider">
            Per 90
          </span>
          <div className="flex items-center gap-3">
            <span className="inline-block min-w-[4rem] rounded px-2 py-1 text-center font-bold text-[#849585] text-xs uppercase leading-none tracking-wider">
              Raw
            </span>
            <span className="inline-block min-w-[3rem] rounded px-2 py-1 text-center font-bold text-[#849585] text-xs uppercase leading-none tracking-wider">
              Pct
            </span>
          </div>
        </div>
      </div>

      <div className="divide-y divide-[#242928]/50">
        {metrics.map((key) => {
          if (key.endsWith("_per_90")) {
            return null;
          }

          const rawVal = profile.raw_metrics[key];
          const pctVal = getPct(key);

          if (rawVal === undefined || pctVal === undefined) {
            return null;
          }

          const per90Key = `${key}_per_90`;
          const hasPer90 =
            metricsSet.has(per90Key) &&
            profile.raw_metrics[per90Key] !== undefined &&
            getPct(per90Key) !== undefined;

          if (hasPer90) {
            return (
              <CombinedMetricRow
                key={key}
                metricKey={key}
                per90Pct={getPct(per90Key)}
                per90Raw={profile.raw_metrics[per90Key]}
                totalPct={pctVal}
                totalRaw={rawVal}
              />
            );
          }

          return (
            <MetricRow
              key={key}
              metricKey={key}
              pctValue={pctVal}
              rawValue={rawVal}
            />
          );
        })}
      </div>
    </div>
  );
}
