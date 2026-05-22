import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useScoutingStore } from "./scouting-store";

// Reset store between tests
beforeEach(() => {
  useScoutingStore.setState({
    _lastStateRestored: false,
    comparisonPool: "position",
    ipPositions: [],
    oopPositions: [],
    positionMatchMode: "all",
    selectedIP: null,
    selectedOP: null,
    sorting: [{ id: "quality_score", desc: true }],
    weight: 50,
    displayColumns: null,
    views: [],
    activeViewId: null,
    isViewModified: false,
  });
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useScoutingStore", () => {
  describe("initial state", () => {
    it("has correct default values", () => {
      const state = useScoutingStore.getState();
      expect(state.comparisonPool).toBe("position");
      expect(state.ipPositions).toEqual([]);
      expect(state.oopPositions).toEqual([]);
      expect(state.positionMatchMode).toBe("all");
      expect(state.selectedIP).toBeNull();
      expect(state.selectedOP).toBeNull();
      expect(state.weight).toBe(50);
      expect(state.displayColumns).toBeNull();
      expect(state.views).toEqual([]);
      expect(state.activeViewId).toBeNull();
      expect(state.isViewModified).toBe(false);
    });
  });

  describe("setSelectedIP", () => {
    it("sets selectedIP and updates weight to 100 when no OP selected", () => {
      const opt = {
        name: "Poacher",
        phase: "In-Possession",
        label: "Poacher",
        positions: ["ST"],
        metrics: [],
        provenance: "preset" as const,
      };
      useScoutingStore.getState().setSelectedIP(opt);
      const state = useScoutingStore.getState();
      expect(state.selectedIP).toEqual(opt);
      expect(state.weight).toBe(100);
    });

    it("sets weight to 50 when both IP and OP are selected", () => {
      const ipOpt = {
        name: "Poacher",
        phase: "In-Possession",
        label: "Poacher",
        positions: ["ST"],
        metrics: [],
        provenance: "preset" as const,
      };
      const opOpt = {
        name: "Pressing Forward",
        phase: "Out-of-Possession",
        label: "Pressing Forward",
        positions: ["ST"],
        metrics: [],
        provenance: "preset" as const,
      };
      useScoutingStore.getState().setSelectedOP(opOpt);
      useScoutingStore.getState().setSelectedIP(ipOpt);
      expect(useScoutingStore.getState().weight).toBe(50);
    });

    it("resets activeViewId and isViewModified", () => {
      useScoutingStore.setState({
        activeViewId: "some-view",
        isViewModified: true,
      });
      useScoutingStore.getState().setSelectedIP({
        name: "Test",
        phase: "IP",
        label: "Test",
        positions: [],
        metrics: [],
        provenance: "preset",
      });
      expect(useScoutingStore.getState().activeViewId).toBeNull();
      expect(useScoutingStore.getState().isViewModified).toBe(false);
    });
  });

  describe("setSelectedOP", () => {
    it("sets selectedOP and updates weight to 0 when no IP selected", () => {
      const opt = {
        name: "Pressing Forward",
        phase: "Out-of-Possession",
        label: "Pressing Forward",
        positions: ["ST"],
        metrics: [],
        provenance: "preset" as const,
      };
      useScoutingStore.getState().setSelectedOP(opt);
      const state = useScoutingStore.getState();
      expect(state.selectedOP).toEqual(opt);
      expect(state.weight).toBe(0);
    });

    it("sets weight to 50 when both IP and OP are selected", () => {
      const ipOpt = {
        name: "Poacher",
        phase: "In-Possession",
        label: "Poacher",
        positions: ["ST"],
        metrics: [],
        provenance: "preset" as const,
      };
      const opOpt = {
        name: "Pressing Forward",
        phase: "Out-of-Possession",
        label: "Pressing Forward",
        positions: ["ST"],
        metrics: [],
        provenance: "preset" as const,
      };
      useScoutingStore.getState().setSelectedIP(ipOpt);
      useScoutingStore.getState().setSelectedOP(opOpt);
      expect(useScoutingStore.getState().weight).toBe(50);
    });
  });

  describe("setIpPositions", () => {
    it("sets ipPositions", () => {
      useScoutingStore.getState().setIpPositions(["D_L", "D_R"]);
      expect(useScoutingStore.getState().ipPositions).toEqual(["D_L", "D_R"]);
    });

    it("sets isViewModified to true when activeViewId exists", () => {
      useScoutingStore.setState({ activeViewId: "view-1" });
      useScoutingStore.getState().setIpPositions(["D_L"]);
      expect(useScoutingStore.getState().isViewModified).toBe(true);
    });

    it("keeps isViewModified false when no activeViewId", () => {
      useScoutingStore.getState().setIpPositions(["D_L"]);
      expect(useScoutingStore.getState().isViewModified).toBe(false);
    });
  });

  describe("setOopPositions", () => {
    it("sets oopPositions", () => {
      useScoutingStore.getState().setOopPositions(["M_C"]);
      expect(useScoutingStore.getState().oopPositions).toEqual(["M_C"]);
    });
  });

  describe("setPositionMatchMode", () => {
    it("sets positionMatchMode", () => {
      useScoutingStore.getState().setPositionMatchMode("any");
      expect(useScoutingStore.getState().positionMatchMode).toBe("any");
    });
  });

  describe("setComparisonPool", () => {
    it("sets comparisonPool", () => {
      useScoutingStore.getState().setComparisonPool("all");
      expect(useScoutingStore.getState().comparisonPool).toBe("all");
    });
  });

  describe("setSorting", () => {
    it("sets sorting with direct value", () => {
      const newSorting = [{ id: "name", desc: false }];
      useScoutingStore.getState().setSorting(newSorting);
      expect(useScoutingStore.getState().sorting).toEqual(newSorting);
    });

    it("sets sorting with updater function", () => {
      useScoutingStore
        .getState()
        .setSorting((prev) => [...prev, { id: "new", desc: true }]);
      const sorting = useScoutingStore.getState().sorting;
      expect(sorting).toHaveLength(2);
      expect(sorting[1]).toEqual({ id: "new", desc: true });
    });
  });

  describe("setWeight", () => {
    it("sets weight", () => {
      useScoutingStore.getState().setWeight(75);
      expect(useScoutingStore.getState().weight).toBe(75);
    });
  });

  describe("setDisplayColumns", () => {
    it("sets displayColumns", () => {
      useScoutingStore.getState().setDisplayColumns(["col1", "col2"]);
      expect(useScoutingStore.getState().displayColumns).toEqual([
        "col1",
        "col2",
      ]);
    });

    it("sets displayColumns to null", () => {
      useScoutingStore.getState().setDisplayColumns(null);
      expect(useScoutingStore.getState().displayColumns).toBeNull();
    });
  });

  describe("computeWeight", () => {
    it("returns 50 when both IP and OP are selected", () => {
      const ipOpt = {
        name: "A",
        phase: "IP",
        label: "A",
        positions: [],
        metrics: [],
        provenance: "preset" as const,
      };
      const opOpt = {
        name: "B",
        phase: "OP",
        label: "B",
        positions: [],
        metrics: [],
        provenance: "preset" as const,
      };
      useScoutingStore.getState().setSelectedIP(ipOpt);
      useScoutingStore.getState().setSelectedOP(opOpt);
      expect(useScoutingStore.getState().weight).toBe(50);
    });

    it("returns 100 when only IP is selected", () => {
      const ipOpt = {
        name: "A",
        phase: "IP",
        label: "A",
        positions: [],
        metrics: [],
        provenance: "preset" as const,
      };
      useScoutingStore.getState().setSelectedIP(ipOpt);
      expect(useScoutingStore.getState().weight).toBe(100);
    });

    it("returns 0 when only OP is selected", () => {
      const opOpt = {
        name: "B",
        phase: "OP",
        label: "B",
        positions: [],
        metrics: [],
        provenance: "preset" as const,
      };
      useScoutingStore.getState().setSelectedOP(opOpt);
      expect(useScoutingStore.getState().weight).toBe(0);
    });

    it("returns fallback when neither is selected", () => {
      useScoutingStore.setState({ weight: 42 });
      // Deselect both
      useScoutingStore.getState().setSelectedIP(null);
      expect(useScoutingStore.getState().weight).toBe(42);
    });
  });

  describe("saveView / loadView / deleteView / renameView", () => {
    it("saveView creates a new view and persists to localStorage", () => {
      useScoutingStore.setState({
        comparisonPool: "all",
        ipPositions: ["D_L"],
        oopPositions: ["M_C"],
        weight: 75,
      });
      useScoutingStore.getState().saveView("My View");

      const state = useScoutingStore.getState();
      expect(state.views).toHaveLength(1);
      expect(state.views[0].name).toBe("My View");
      expect(state.views[0].comparisonPool).toBe("all");
      expect(state.views[0].ipPositions).toEqual(["D_L"]);
      expect(state.views[0].weight).toBe(75);
      expect(state.activeViewId).toBe(state.views[0].id);
      expect(state.isViewModified).toBe(false);
    });

    it("saveView updates existing view when activeViewId matches", () => {
      useScoutingStore.getState().saveView("Original");
      const viewId = useScoutingStore.getState().views[0].id;

      useScoutingStore.setState({ weight: 90 });
      useScoutingStore.getState().saveView("Updated");

      const state = useScoutingStore.getState();
      expect(state.views).toHaveLength(1);
      expect(state.views[0].name).toBe("Updated");
      expect(state.views[0].weight).toBe(90);
      expect(state.views[0].id).toBe(viewId);
    });

    it("loadView restores view state and sets activeViewId", () => {
      const view = {
        id: "test-view-id",
        name: "Test View",
        createdAt: Date.now(),
        comparisonPool: "all" as const,
        displayColumns: ["col1"] as string[] | null,
        ipPositions: ["D_L"],
        oopPositions: ["M_C"],
        positionMatchMode: "any" as const,
        sorting: [{ id: "name", desc: false }],
        weight: 80,
      };
      useScoutingStore.getState().loadView(view);

      const state = useScoutingStore.getState();
      expect(state.activeViewId).toBe("test-view-id");
      expect(state.comparisonPool).toBe("all");
      expect(state.ipPositions).toEqual(["D_L"]);
      expect(state.oopPositions).toEqual(["M_C"]);
      expect(state.positionMatchMode).toBe("any");
      expect(state.weight).toBe(80);
      expect(state.sorting).toEqual([{ id: "name", desc: false }]);
      expect(state.isViewModified).toBe(false);
      expect(state.selectedIP).toBeNull();
      expect(state.selectedOP).toBeNull();
    });

    it("deleteView removes view and clears activeViewId if it was active", () => {
      useScoutingStore.getState().saveView("To Delete");
      const viewId = useScoutingStore.getState().views[0].id;

      useScoutingStore.getState().deleteView(viewId);

      const state = useScoutingStore.getState();
      expect(state.views).toHaveLength(0);
      expect(state.activeViewId).toBeNull();
      expect(state.isViewModified).toBe(false);
    });

    it("deleteView preserves activeViewId if deleted view was not active", () => {
      // Create two views by resetting activeViewId between saves
      useScoutingStore.getState().saveView("View 1");
      const view1Id = useScoutingStore.getState().views[0].id;

      // Reset activeViewId so next saveView creates a new view
      useScoutingStore.getState().resetView();
      useScoutingStore.getState().saveView("View 2");
      const view2Id = useScoutingStore.getState().views[1].id;

      // Delete view 1 while view 2 is active
      useScoutingStore.getState().deleteView(view1Id);

      const state = useScoutingStore.getState();
      expect(state.views).toHaveLength(1);
      expect(state.activeViewId).toBe(view2Id);
    });

    it("renameView updates the name of a view", () => {
      useScoutingStore.getState().saveView("Original Name");
      const viewId = useScoutingStore.getState().views[0].id;

      useScoutingStore.getState().renameView(viewId, "New Name");

      expect(useScoutingStore.getState().views[0].name).toBe("New Name");
    });
  });

  describe("resetView", () => {
    it("resets activeViewId and isViewModified", () => {
      useScoutingStore.setState({
        activeViewId: "some-view",
        isViewModified: true,
      });
      useScoutingStore.getState().resetView();
      expect(useScoutingStore.getState().activeViewId).toBeNull();
      expect(useScoutingStore.getState().isViewModified).toBe(false);
    });
  });

  describe("restoreLastState", () => {
    it("does nothing if already restored", () => {
      useScoutingStore.setState({ _lastStateRestored: true, weight: 99 });
      useScoutingStore.getState().restoreLastState();
      expect(useScoutingStore.getState().weight).toBe(99);
    });

    it("restores state from localStorage", () => {
      const lastState = {
        comparisonPool: "all" as const,
        displayColumns: null as string[] | null,
        ipPositions: ["D_L"],
        oopPositions: ["M_C"],
        positionMatchMode: "any" as const,
        sorting: [{ id: "name", desc: false }],
        weight: 80,
      };
      localStorage.setItem(
        "fm-valuescout-scouting-last-state",
        JSON.stringify(lastState)
      );

      useScoutingStore.getState().restoreLastState();

      const state = useScoutingStore.getState();
      expect(state._lastStateRestored).toBe(true);
      expect(state.comparisonPool).toBe("all");
      expect(state.weight).toBe(80);
      expect(state.ipPositions).toEqual(["D_L"]);
    });

    it("sets _lastStateRestored to true even when no saved state", () => {
      useScoutingStore.getState().restoreLastState();
      expect(useScoutingStore.getState()._lastStateRestored).toBe(true);
    });
  });

  describe("loadSavedViews", () => {
    it("loads views from localStorage", () => {
      const views = [
        {
          id: "v1",
          name: "Saved View",
          createdAt: Date.now(),
          comparisonPool: "position" as const,
          displayColumns: null as string[] | null,
          ipPositions: [],
          oopPositions: [],
          positionMatchMode: "all" as const,
          sorting: [],
          weight: 50,
        },
      ];
      localStorage.setItem(
        "fm-valuescout-scouting-views",
        JSON.stringify(views)
      );

      useScoutingStore.getState().loadSavedViews();
      expect(useScoutingStore.getState().views).toEqual(views);
    });
  });
});
