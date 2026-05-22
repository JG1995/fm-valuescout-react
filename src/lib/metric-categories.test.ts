import { describe, expect, it } from "vitest";
import {
  ALL_CATEGORIES,
  getCategoryForMetric,
  METRIC_CATEGORIES,
  metricDisplayName,
} from "./metric-categories";

describe("METRIC_CATEGORIES", () => {
  it("is a non-empty record", () => {
    expect(Object.keys(METRIC_CATEGORIES).length).toBeGreaterThan(0);
  });

  it("every category has at least one metric", () => {
    for (const [category, metrics] of Object.entries(METRIC_CATEGORIES)) {
      expect(metrics.length, `${category} should have metrics`).toBeGreaterThan(
        0
      );
    }
  });

  it("no metric appears in multiple categories", () => {
    const seen = new Set<string>();
    for (const [category, metrics] of Object.entries(METRIC_CATEGORIES)) {
      for (const m of metrics) {
        expect(
          seen.has(m),
          `metric "${m}" should not appear in multiple categories (found again in "${category}")`
        ).toBe(false);
        seen.add(m);
      }
    }
  });
});

describe("ALL_CATEGORIES", () => {
  it("matches the keys of METRIC_CATEGORIES", () => {
    expect(ALL_CATEGORIES).toEqual(Object.keys(METRIC_CATEGORIES));
  });
});

describe("getCategoryForMetric", () => {
  it("returns the correct category for a known metric", () => {
    expect(getCategoryForMetric("goals")).toBe("Attacking & Finishing");
    expect(getCategoryForMetric("assists")).toBe(
      "Creativity & Chance Creation"
    );
    expect(getCategoryForMetric("tackles_attempted")).toBe("Defensive Actions");
    expect(getCategoryForMetric("headers_won")).toBe("Aerial Presence");
    expect(getCategoryForMetric("saves")).toBe("Goalkeeper & Shot Stopping");
    expect(getCategoryForMetric("yellow_cards")).toBe(
      "Discipline & Error Margins"
    );
    expect(getCategoryForMetric("average_rating")).toBe("Match Impact");
  });

  it("returns undefined for an unknown metric", () => {
    expect(getCategoryForMetric("nonexistent_metric")).toBeUndefined();
  });

  it("returns undefined for empty string", () => {
    expect(getCategoryForMetric("")).toBeUndefined();
  });

  it("is idempotent: calling twice returns same result", () => {
    const first = getCategoryForMetric("goals");
    const second = getCategoryForMetric("goals");
    expect(first).toBe(second);
  });
});

describe("metricDisplayName", () => {
  it("replaces hyphens with spaces", () => {
    expect(metricDisplayName("goals-per-90")).toBe("Goals Per 90");
  });

  it("replaces underscores with spaces", () => {
    expect(metricDisplayName("goals_per_90")).toBe("Goals Per 90");
  });

  it("capitalizes the first letter of each word", () => {
    expect(metricDisplayName("shots_on_target")).toBe("Shots On Target");
  });

  it("applies xG override", () => {
    expect(metricDisplayName("xg")).toBe("xG");
  });

  it("applies xG per 90 override", () => {
    expect(metricDisplayName("xg_per_90")).toBe("xG per 90");
  });

  it("applies xA override", () => {
    expect(metricDisplayName("xa")).toBe("xA");
  });

  it("applies np-xG override", () => {
    expect(metricDisplayName("np-xg")).toBe("Non-Penalty xG");
  });

  it("applies xG Overperformance override", () => {
    expect(metricDisplayName("xg-op")).toBe("xG Overperformance");
  });

  it("applies xG Prevented override", () => {
    expect(metricDisplayName("xgp")).toBe("xG Prevented");
  });

  it("applies Expected Save % override", () => {
    expect(metricDisplayName("expected_save_percentage")).toBe(
      "Expected Save %"
    );
  });

  it("handles simple metric without special characters", () => {
    expect(metricDisplayName("goals")).toBe("Goals");
  });

  it("handles empty string", () => {
    expect(metricDisplayName("")).toBe("");
  });

  it("handles metric with mixed hyphens and underscores", () => {
    // "np-xg_per_90" -> "np xg per 90" -> "Non-Penalty xG per 90"
    expect(metricDisplayName("np-xg_per_90")).toBe("Non-Penalty xG per 90");
  });
});
