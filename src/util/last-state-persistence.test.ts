import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LastScoutingState } from "./last-state-persistence";
import { loadLastState, saveLastState } from "./last-state-persistence";

describe("last-state-persistence", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe("loadLastState", () => {
    it("returns null when nothing stored", () => {
      expect(loadLastState()).toBeNull();
    });

    it("returns parsed state when valid JSON stored", () => {
      const state: LastScoutingState = {
        comparisonPool: "all",
        displayColumns: ["col1", "col2"],
        ipPositions: ["D_L"],
        oopPositions: ["M_C"],
        positionMatchMode: "any",
        sorting: [{ id: "quality_score", desc: false }],
        weight: 75,
      };
      localStorage.setItem(
        "fm-valuescout-scouting-last-state",
        JSON.stringify(state)
      );
      const loaded = loadLastState();
      expect(loaded).toEqual(state);
    });

    it("returns null for corrupted JSON", () => {
      localStorage.setItem("fm-valuescout-scouting-last-state", "not-json");
      expect(loadLastState()).toBeNull();
    });

    it("returns null when stored value is not an object", () => {
      localStorage.setItem(
        "fm-valuescout-scouting-last-state",
        JSON.stringify("string")
      );
      expect(loadLastState()).toBeNull();
    });

    it("returns null when stored value is null JSON", () => {
      localStorage.setItem(
        "fm-valuescout-scouting-last-state",
        JSON.stringify(null)
      );
      expect(loadLastState()).toBeNull();
    });

    it("returns parsed array as-is (arrays pass typeof object check)", () => {
      localStorage.setItem(
        "fm-valuescout-scouting-last-state",
        JSON.stringify([1, 2, 3])
      );
      // The function checks `typeof parsed !== "object"` but arrays are objects
      const result = loadLastState();
      expect(result).toEqual([1, 2, 3]);
    });
  });

  describe("saveLastState", () => {
    it("saves state to localStorage", () => {
      const state: LastScoutingState = {
        comparisonPool: "position",
        displayColumns: null,
        ipPositions: [],
        oopPositions: [],
        positionMatchMode: "all",
        sorting: [],
        weight: 50,
      };
      saveLastState(state);
      const raw = localStorage.getItem("fm-valuescout-scouting-last-state");
      expect(JSON.parse(raw ?? "null")).toEqual(state);
    });

    it("round-trips: save then load returns same data", () => {
      const state: LastScoutingState = {
        comparisonPool: "all",
        displayColumns: ["a", "b"],
        ipPositions: ["D_L", "D_R"],
        oopPositions: ["M_C"],
        positionMatchMode: "any",
        sorting: [{ id: "name", desc: true }],
        weight: 60,
      };
      saveLastState(state);
      expect(loadLastState()).toEqual(state);
    });

    it("handles localStorage write failure gracefully", () => {
      const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
      setItemSpy.mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });
      const state: LastScoutingState = {
        comparisonPool: "position",
        displayColumns: null,
        ipPositions: [],
        oopPositions: [],
        positionMatchMode: "all",
        sorting: [],
        weight: 50,
      };
      expect(() => saveLastState(state)).not.toThrow();
      setItemSpy.mockRestore();
    });
  });
});
