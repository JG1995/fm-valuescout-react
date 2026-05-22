import { describe, expect, it } from "vitest";
import {
  formatPosition,
  formatPositions,
  formatPositionsString,
} from "./format-positions";

describe("formatPosition", () => {
  it("removes underscore from position", () => {
    expect(formatPosition("D_L")).toBe("DL");
  });

  it("returns position unchanged if no underscore", () => {
    expect(formatPosition("GK")).toBe("GK");
  });

  it("handles empty string", () => {
    expect(formatPosition("")).toBe("");
  });

  it("only removes first underscore", () => {
    expect(formatPosition("AM_C_L")).toBe("AMC_L");
  });
});

describe("formatPositionsString", () => {
  it("formats comma-separated positions string", () => {
    expect(formatPositionsString("D_L, M_C, AM_R")).toBe("DL, MC, AMR");
  });

  it("returns empty string unchanged", () => {
    expect(formatPositionsString("")).toBe("");
  });

  it("trims whitespace around tokens", () => {
    expect(formatPositionsString("D_L ,  M_C ")).toBe("DL, MC");
  });

  it("handles single position", () => {
    expect(formatPositionsString("GK")).toBe("GK");
  });
});

describe("formatPositions", () => {
  it("returns empty string for empty array", () => {
    expect(formatPositions([])).toBe("");
  });

  it("formats a single sideless role (GK)", () => {
    expect(formatPositions(["GK"])).toBe("GK");
  });

  it("formats a single positioned role", () => {
    expect(formatPositions(["D_L"])).toBe("D (L)");
  });

  it("groups roles with same sides", () => {
    // D_L and WB_L share the same side, so they should be grouped
    expect(formatPositions(["D_L", "WB_L"])).toBe("D/WB (L)");
  });

  it("formats multiple sides for same role", () => {
    // SIDE_ORDER is ["R", "L", "C"], so output is RLC
    expect(formatPositions(["D_L", "D_C", "D_R"])).toBe("D (RLC)");
  });

  it("orders sides according to SIDE_ORDER: R, L, C", () => {
    // Regardless of input order, sides are output in R, L, C order
    expect(formatPositions(["D_R", "D_L", "D_C"])).toBe("D (RLC)");
  });

  it("assembles output in correct order: GK, defenders, DM, midfielders, ST", () => {
    const result = formatPositions(["GK", "D_C", "M_C", "ST"]);
    expect(result).toBe("GK, D (C), M (C), ST");
  });

  it("handles complex formation with multiple roles and sides", () => {
    const result = formatPositions([
      "GK",
      "D_R",
      "D_C",
      "D_L",
      "WB_R",
      "WB_L",
      "M_C",
      "AM_R",
      "AM_L",
      "ST",
    ]);
    expect(result).toBe("GK, D (RLC), WB (RL), M (C), AM (RL), ST");
  });

  it("handles DM as sideless role", () => {
    expect(formatPositions(["DM"])).toBe("DM");
  });

  it("places DM between defenders and midfielders", () => {
    const result = formatPositions(["D_C", "DM", "M_C"]);
    expect(result).toBe("D (C), DM, M (C)");
  });

  it("handles only sideless roles", () => {
    expect(formatPositions(["GK", "DM", "ST"])).toBe("GK, DM, ST");
  });

  it("handles only positioned roles", () => {
    expect(formatPositions(["D_L", "M_C", "AM_R"])).toBe(
      "D (L), M (C), AM (R)"
    );
  });

  it("does not group roles with different sides", () => {
    // D_L and M_C have different sides, so they should not be grouped
    expect(formatPositions(["D_L", "M_C"])).toBe("D (L), M (C)");
  });

  it("groups D and WB when they share the same sides", () => {
    expect(formatPositions(["D_L", "D_R", "WB_L", "WB_R"])).toBe("D/WB (RL)");
  });

  it("does not group D and M when they have different sides", () => {
    expect(formatPositions(["D_L", "M_R"])).toBe("D (L), M (R)");
  });
});
