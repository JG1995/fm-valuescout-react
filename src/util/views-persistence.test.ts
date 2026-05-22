import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ScoutingView } from "@/types/scouting-view";
import { loadViews, saveViews } from "./views-persistence";

function makeView(overrides: Partial<ScoutingView> = {}): ScoutingView {
  return {
    id: "test-id",
    name: "Test View",
    createdAt: Date.now(),
    comparisonPool: "position",
    displayColumns: null,
    ipPositions: [],
    oopPositions: [],
    positionMatchMode: "all",
    sorting: [],
    weight: 50,
    ...overrides,
  };
}

describe("views-persistence", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe("loadViews", () => {
    it("returns empty array when nothing stored", () => {
      expect(loadViews()).toEqual([]);
    });

    it("returns parsed views when valid JSON stored", () => {
      const views = [
        makeView({ id: "1", name: "View 1" }),
        makeView({ id: "2", name: "View 2" }),
      ];
      localStorage.setItem(
        "fm-valuescout-scouting-views",
        JSON.stringify(views)
      );
      expect(loadViews()).toEqual(views);
    });

    it("returns empty array for corrupted JSON", () => {
      localStorage.setItem("fm-valuescout-scouting-views", "not-json");
      expect(loadViews()).toEqual([]);
    });

    it("returns empty array when stored value is not an array", () => {
      localStorage.setItem(
        "fm-valuescout-scouting-views",
        JSON.stringify({ not: "an array" })
      );
      expect(loadViews()).toEqual([]);
    });

    it("returns empty array when stored value is null JSON", () => {
      localStorage.setItem(
        "fm-valuescout-scouting-views",
        JSON.stringify(null)
      );
      expect(loadViews()).toEqual([]);
    });
  });

  describe("saveViews", () => {
    it("saves views to localStorage", () => {
      const views = [makeView({ id: "1" })];
      saveViews(views);
      const raw = localStorage.getItem("fm-valuescout-scouting-views");
      expect(JSON.parse(raw ?? "[]")).toEqual(views);
    });

    it("saves empty array", () => {
      saveViews([]);
      const raw = localStorage.getItem("fm-valuescout-scouting-views");
      expect(JSON.parse(raw ?? "[]")).toEqual([]);
    });

    it("round-trips: save then load returns same data", () => {
      const views = [
        makeView({ id: "1", name: "View 1", weight: 75 }),
        makeView({ id: "2", name: "View 2", weight: 25 }),
      ];
      saveViews(views);
      expect(loadViews()).toEqual(views);
    });

    it("handles localStorage write failure gracefully", () => {
      const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
      setItemSpy.mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });
      expect(() => saveViews([makeView()])).not.toThrow();
      setItemSpy.mockRestore();
    });
  });
});
