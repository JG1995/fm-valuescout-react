import { useMemo } from "react";
import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";
import { METRIC_CATEGORIES } from "@/features/player-profile/constants/metric-categories";
import type { PlayerProfile } from "@/lib/types";

interface RadarChartProps {
  mode: "all" | "position";
  profile: PlayerProfile;
  selectedPosition: string | null;
  unstyled?: boolean;
}

const RADAR_CATEGORIES = [
  { label: "Attacking", key: "Attacking & Finishing" },
  { label: "Creativity", key: "Creativity & Chance Creation" },
  { label: "Transition", key: "Transition & Ball Progression" },
  { label: "Defence", key: "Defensive Actions" },
  { label: "Aerial", key: "Aerial Presence" },
  { label: "Discipline", key: "Discipline & Error Margins" },
] as const;

function averageOf<T>(values: T[], map: (v: T) => number): number | null {
  if (values.length === 0) {
    return null;
  }
  return values.reduce((sum, v) => sum + map(v), 0) / values.length;
}

export function RadarChartPanel({
  mode,
  profile,
  selectedPosition,
  unstyled,
}: RadarChartProps) {
  const radarData = useMemo(() => {
    const percentiles =
      mode === "all" || !hasPositionPercentiles(profile, selectedPosition)
        ? profile.percentiles_all
        : profile.percentiles_by_position[
            selectedPosition ?? profile.positions_list[0]
          ];

    if (!percentiles) {
      return [];
    }

    return RADAR_CATEGORIES.reduce<{ category: string; value: number }[]>(
      (acc, { label, key }) => {
        const metricKeys = METRIC_CATEGORIES[key];
        if (!metricKeys || metricKeys.length === 0) {
          return acc;
        }

        const values = metricKeys
          .map((mk) => percentiles[mk])
          .filter(
            (v): v is number => typeof v === "number" && !Number.isNaN(v)
          );

        if (values.length === 0) {
          return acc;
        }

        const avg = averageOf(values, (v) => v) as number;
        acc.push({ category: label, value: Math.round(avg * 10) / 10 });
        return acc;
      },
      []
    );
  }, [mode, profile, selectedPosition]);

  const chartContent =
    radarData.length === 0 ? (
      <p className="text-[#849585] text-xs">No metric data available</p>
    ) : (
      <ResponsiveContainer height={240} width={280}>
        <RadarChart
          data={radarData}
          margin={{ top: 0, right: 24, bottom: 0, left: 24 }}
        >
          <PolarGrid stroke="#2a302c" />
          <PolarAngleAxis
            dataKey="category"
            tick={{
              fill: "#849585",
              fontSize: 11,
              fontFamily: "Space Grotesk",
            }}
          />
          <Radar
            dataKey="value"
            dot={{ fill: "#00FF88", r: 3 }}
            fill="#00FF88"
            fillOpacity={0.1}
            stroke="#00FF88"
            strokeWidth={1.5}
          />
        </RadarChart>
      </ResponsiveContainer>
    );

  if (unstyled) {
    return (
      <div className="flex items-center justify-center">{chartContent}</div>
    );
  }

  return (
    <div className="shrink-0 rounded-lg border border-[#242928] bg-[#111413] px-3 pt-1 pb-1">
      {chartContent}
    </div>
  );
}

function hasPositionPercentiles(
  profile: PlayerProfile,
  selectedPosition: string | null
): boolean {
  const pos = selectedPosition ?? profile.positions_list[0];
  if (!pos) {
    return false;
  }
  const pct = profile.percentiles_by_position[pos];
  return pct !== undefined && Object.keys(pct).length > 0;
}
