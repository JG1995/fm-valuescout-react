import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadCollapsed, saveCollapsed } from "./collapse-persistence";

describe("collapse-persistence", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe("loadCollapsed", () => {
    it("returns default for unknown viewId when nothing stored", () => {
      const result = loadCollapsed("nonexistent-view");
      expect(result).toBeInstanceOf(Set);
      expect(result.size).toBe(0);
    });

    it("returns default sections for archetype-list", () => {
      const result = loadCollapsed("archetype-list");
      expect(result).toEqual(new Set(["Community"]));
    });

    it("returns default sections for custom-metrics", () => {
      const result = loadCollapsed("custom-metrics");
      expect(result).toEqual(new Set(["Community"]));
    });

    it("returns default sections for archetype-panel", () => {
      const result = loadCollapsed("archetype-panel");
      expect(result).toEqual(new Set(["Community"]));
    });

    it("returns stored sections when available", () => {
      localStorage.setItem(
        "fm-valuescout-ui-collapsed-sections",
        JSON.stringify({ "my-view": ["section-a", "section-b"] })
      );
      const result = loadCollapsed("my-view");
      expect(result).toEqual(new Set(["section-a", "section-b"]));
    });

    it("returns empty set for corrupted JSON", () => {
      localStorage.setItem("fm-valuescout-ui-collapsed-sections", "not-json");
      const result = loadCollapsed("any-view");
      expect(result).toBeInstanceOf(Set);
      expect(result.size).toBe(0);
    });

    it("returns empty set when stored value is not an object", () => {
      localStorage.setItem(
        "fm-valuescout-ui-collapsed-sections",
        JSON.stringify("string-value")
      );
      const result = loadCollapsed("any-view");
      expect(result.size).toBe(0);
    });

    it("returns empty set when stored value is an array at top level", () => {
      localStorage.setItem(
        "fm-valuescout-ui-collapsed-sections",
        JSON.stringify([1, 2, 3])
      );
      const result = loadCollapsed("any-view");
      expect(result.size).toBe(0);
    });

    it("returns empty set when stored value is null", () => {
      localStorage.setItem(
        "fm-valuescout-ui-collapsed-sections",
        JSON.stringify(null)
      );
      const result = loadCollapsed("any-view");
      expect(result.size).toBe(0);
    });

    it("returns default when stored sections for viewId is not an array", () => {
      localStorage.setItem(
        "fm-valuescout-ui-collapsed-sections",
        JSON.stringify({ "archetype-list": "not-an-array" })
      );
      const result = loadCollapsed("archetype-list");
      expect(result).toEqual(new Set(["Community"]));
    });
  });

  describe("saveCollapsed", () => {
    it("saves collapsed sections to localStorage", () => {
      saveCollapsed("my-view", new Set(["a", "b"]));
      const raw = localStorage.getItem("fm-valuescout-ui-collapsed-sections");
      const parsed = JSON.parse(raw ?? "{}");
      expect(parsed["my-view"]).toEqual(["a", "b"]);
    });

    it("preserves other views when saving", () => {
      localStorage.setItem(
        "fm-valuescout-ui-collapsed-sections",
        JSON.stringify({ "other-view": ["x"] })
      );
      saveCollapsed("my-view", new Set(["a"]));
      const raw = localStorage.getItem("fm-valuescout-ui-collapsed-sections");
      const parsed = JSON.parse(raw ?? "{}");
      expect(parsed["other-view"]).toEqual(["x"]);
      expect(parsed["my-view"]).toEqual(["a"]);
    });

    it("overwrites existing view data", () => {
      saveCollapsed("my-view", new Set(["old"]));
      saveCollapsed("my-view", new Set(["new"]));
      const raw = localStorage.getItem("fm-valuescout-ui-collapsed-sections");
      const parsed = JSON.parse(raw ?? "{}");
      expect(parsed["my-view"]).toEqual(["new"]);
    });

    it("round-trips: save then load returns same data", () => {
      const original = new Set(["section-1", "section-2"]);
      saveCollapsed("test-view", original);
      const loaded = loadCollapsed("test-view");
      expect(loaded).toEqual(original);
    });

    it("handles empty set", () => {
      saveCollapsed("test-view", new Set());
      const loaded = loadCollapsed("test-view");
      expect(loaded.size).toBe(0);
    });

    it("handles localStorage write failure gracefully", () => {
      const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
      setItemSpy.mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });
      // Should not throw
      expect(() => saveCollapsed("test-view", new Set(["a"]))).not.toThrow();
      setItemSpy.mockRestore();
    });
  });
});
