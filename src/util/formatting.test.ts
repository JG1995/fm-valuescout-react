import { describe, expect, it } from "vitest";
import {
  formatApps,
  formatMetricValue,
  formatValue,
  getMetricTier,
} from "./formatting";

describe("getMetricTier", () => {
  it("returns 'elite' for values >= 90", () => {
    expect(getMetricTier(90)).toBe("elite");
    expect(getMetricTier(95)).toBe("elite");
    expect(getMetricTier(100)).toBe("elite");
  });

  it("returns 'high' for values 75-89", () => {
    expect(getMetricTier(75)).toBe("high");
    expect(getMetricTier(80)).toBe("high");
    expect(getMetricTier(89)).toBe("high");
  });

  it("returns 'mid' for values 50-74", () => {
    expect(getMetricTier(50)).toBe("mid");
    expect(getMetricTier(60)).toBe("mid");
    expect(getMetricTier(74)).toBe("mid");
  });

  it("returns 'low' for values < 50", () => {
    expect(getMetricTier(49)).toBe("low");
    expect(getMetricTier(0)).toBe("low");
    expect(getMetricTier(25)).toBe("low");
  });

  it("returns 'low' for negative values", () => {
    expect(getMetricTier(-1)).toBe("low");
    expect(getMetricTier(-100)).toBe("low");
  });

  it("is monotonic: higher values never produce lower tiers", () => {
    const tiers = ["low", "mid", "high", "elite"];
    const tierOrder = (v: number) => tiers.indexOf(getMetricTier(v));
    for (let i = 0; i <= 100; i += 5) {
      expect(tierOrder(i + 5)).toBeGreaterThanOrEqual(tierOrder(i));
    }
  });
});

describe("formatMetricValue", () => {
  it("formats ratio metrics as percentage with 1 decimal", () => {
    expect(formatMetricValue(0.75, "tackle_completion_ratio")).toBe("75.0%");
    expect(formatMetricValue(0.5, "cross_completion_ratio")).toBe("50.0%");
  });

  it("formats percentage metrics with 1 decimal and % sign", () => {
    expect(formatMetricValue(75.5, "expected_save_percentage")).toBe("75.5%");
  });

  it("formats average_rating with 2 decimals", () => {
    expect(formatMetricValue(7.25, "average_rating")).toBe("7.25");
  });

  it("formats distance_covered with km suffix", () => {
    expect(formatMetricValue(10.5, "distance_covered")).toBe("10.50 km");
    expect(formatMetricValue(8.3, "distance_covered_per_90")).toBe("8.30 km");
  });

  it("formats per_90 metrics with 2 decimals", () => {
    expect(formatMetricValue(0.5, "goals_per_90")).toBe("0.50");
    expect(formatMetricValue(1.25, "assists_per_90")).toBe("1.25");
  });

  it("formats per_shot metrics with 2 decimals", () => {
    expect(formatMetricValue(0.12, "xg_per_shot")).toBe("0.12");
  });

  it("formats integer values without decimals", () => {
    expect(formatMetricValue(10, "goals")).toBe("10");
    expect(formatMetricValue(5, "shots")).toBe("5");
  });

  it("formats non-integer values with 2 decimals", () => {
    expect(formatMetricValue(10.5, "goals")).toBe("10.50");
  });

  it("handles zero value", () => {
    expect(formatMetricValue(0, "goals")).toBe("0");
    expect(formatMetricValue(0, "goals_per_90")).toBe("0.00");
  });

  it("handles ratio metric with value 1.0 (100%)", () => {
    expect(formatMetricValue(1.0, "penalties_scored_ratio")).toBe("100.0%");
  });
});

describe("formatValue", () => {
  it("returns 'N/A' for null", () => {
    expect(formatValue(null)).toBe("N/A");
  });

  it("returns 'N/A' for 0", () => {
    expect(formatValue(0)).toBe("N/A");
  });

  it("returns 'Not for Sale' for MAX_SAFE_INTEGER", () => {
    expect(formatValue(9_007_199_254_740_991)).toBe("Not for Sale");
  });

  it("returns 'Not for Sale' for MAX_SAFE_INTEGER as BigInt", () => {
    expect(formatValue(9_007_199_254_740_991n)).toBe("Not for Sale");
  });

  it("formats positive values with euro sign and locale formatting", () => {
    expect(formatValue(1_000_000)).toBe("€1,000,000");
    expect(formatValue(50_000)).toBe("€50,000");
  });

  it("formats small values", () => {
    expect(formatValue(1)).toBe("€1");
  });

  it("returns 'N/A' for undefined (nullish)", () => {
    expect(formatValue(null)).toBe("N/A");
  });
});

describe("formatApps", () => {
  it("formats start and sub appearances", () => {
    expect(formatApps(10, 3)).toBe("10 (3)");
  });

  it("handles zero values", () => {
    expect(formatApps(0, 0)).toBe("0 (0)");
  });

  it("handles zero subs", () => {
    expect(formatApps(15, 0)).toBe("15 (0)");
  });

  it("handles zero starts", () => {
    expect(formatApps(0, 5)).toBe("0 (5)");
  });
});
