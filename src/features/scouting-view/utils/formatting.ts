export function getMetricTier(value: number): "high" | "mid" | "low" | "elite" {
  if (value >= 90) {
    return "elite";
  }
  if (value >= 75) {
    return "high";
  }
  if (value >= 50) {
    return "mid";
  }
  return "low";
}

export function formatMetricValue(value: number, metricName: string): string {
  if (metricName.endsWith("_ratio")) {
    return `${(value * 100).toFixed(1)}%`;
  }
  if (metricName.endsWith("_percentage")) {
    return `${value.toFixed(1)}%`;
  }
  if (metricName === "average_rating") {
    return value.toFixed(2);
  }
  if (metricName.includes("distance_covered")) {
    return `${value.toFixed(2)} km`;
  }
  if (metricName.includes("_per_90") || metricName.endsWith("_per_shot")) {
    return value.toFixed(2);
  }
  if (Math.abs(value - Math.round(value)) < 1e-6) {
    return Math.round(value).toString();
  }
  return value.toFixed(2);
}

import type { PlayerRow } from "@/lib/types";

export function formatValue(val: PlayerRow["transfer_value"]): string {
  if (val == null || val === 0) {
    return "N/A";
  }
  if (val === 9_007_199_254_740_991 || val === 9_007_199_254_740_991n) {
    return "Not for Sale";
  }
  return `€${val.toLocaleString()}`;
}

export function formatApps(start: number, sub: number): string {
  return `${start} (${sub})`;
}
