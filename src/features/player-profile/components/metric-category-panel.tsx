import { useCallback, useMemo } from "react";
import { METRIC_LABEL_CLASS } from "@/features/player-profile/constants/metric-categories";
import type { PlayerProfile } from "@/lib/types";
import { CombinedMetricRow } from "./combined-metric-row";
import { MetricRow } from "./metric-row";

const MAX_ROWS_PER_COLUMN = 10;

interface MetricCategoryPanelProps {
  category: string;
  metrics: string[];
  mode: "all" | "position";
  profile: PlayerProfile;
  selectedPosition: string | null;
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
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

  const getPct = useCallback(
    (key: string) =>
      mode === "position" && pctSource
        ? pctSource[key]
        : profile.percentiles_all[key],
    [mode, pctSource, profile.percentiles_all]
  );

  const metricsSet = useMemo(() => new Set(metrics), [metrics]);

  const visibleMetrics = useMemo(() => {
    const result: (
      | {
          key: string;
          type: "combined";
          per90Pct: number;
          per90Raw: number;
          totalPct: number;
          totalRaw: number;
        }
      | {
          key: string;
          type: "simple";
          totalPct: number;
          totalRaw: number;
        }
    )[] = [];

    for (const key of metrics) {
      if (key.endsWith("_per_90")) {
        continue;
      }

      const rawVal = profile.raw_metrics[key];
      const pctVal = getPct(key);

      if (rawVal === undefined || pctVal === undefined) {
        continue;
      }

      const per90Key = `${key}_per_90`;
      const hasPer90 =
        metricsSet.has(per90Key) &&
        profile.raw_metrics[per90Key] !== undefined &&
        getPct(per90Key) !== undefined;

      if (hasPer90) {
        result.push({
          key,
          per90Pct: getPct(per90Key) as number,
          per90Raw: profile.raw_metrics[per90Key] as number,
          totalPct: pctVal,
          totalRaw: rawVal,
          type: "combined",
        });
      } else {
        result.push({
          key,
          totalPct: pctVal,
          totalRaw: rawVal,
          type: "simple",
        });
      }
    }

    return result;
  }, [metrics, profile.raw_metrics, metricsSet, getPct]);

  const columns = useMemo(
    () => chunkArray(visibleMetrics, MAX_ROWS_PER_COLUMN),
    [visibleMetrics]
  );

  return (
    <div className="flex flex-wrap gap-4">
      {columns.map((col, colIdx) => (
        <div
          className="rounded-lg border border-[#242928] bg-[#111413]"
          key={col[0]?.key ?? colIdx}
        >
          <div className="flex items-start gap-3 border-[#242928] border-b px-3 pt-2 pb-1.5">
            <div className={`${METRIC_LABEL_CLASS} flex flex-col text-xs`}>
              <div className="text-[11px] leading-none">&nbsp;</div>
              <span className="font-medium text-[#849585] text-[11px] uppercase tracking-wider">
                {colIdx === 0 ? category : "\u00A0"}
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
            {col.map((m) =>
              m.type === "combined" ? (
                <CombinedMetricRow
                  key={m.key}
                  metricKey={m.key}
                  per90Pct={m.per90Pct}
                  per90Raw={m.per90Raw}
                  totalPct={m.totalPct}
                  totalRaw={m.totalRaw}
                />
              ) : (
                <MetricRow
                  key={m.key}
                  metricKey={m.key}
                  pctValue={m.totalPct}
                  rawValue={m.totalRaw}
                />
              )
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
