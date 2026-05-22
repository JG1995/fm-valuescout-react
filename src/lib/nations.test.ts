import { describe, expect, it } from "vitest";
import { nationToFlagClass } from "./nations";

describe("nationToFlagClass", () => {
  it("returns correct flag class for IOC code (3-letter)", () => {
    expect(nationToFlagClass("ENG")).toBe("fi fi-gb-eng");
    expect(nationToFlagClass("BRA")).toBe("fi fi-br");
    expect(nationToFlagClass("GER")).toBe("fi fi-de");
    expect(nationToFlagClass("FRA")).toBe("fi fi-fr");
    expect(nationToFlagClass("ESP")).toBe("fi fi-es");
  });

  it("returns correct flag class for full country name", () => {
    expect(nationToFlagClass("England")).toBe("fi fi-gb-eng");
    expect(nationToFlagClass("Brazil")).toBe("fi fi-br");
    expect(nationToFlagClass("Germany")).toBe("fi fi-de");
    expect(nationToFlagClass("France")).toBe("fi fi-fr");
    expect(nationToFlagClass("Spain")).toBe("fi fi-es");
  });

  it("returns null for empty string", () => {
    expect(nationToFlagClass("")).toBeNull();
  });

  it("returns null for unknown nation", () => {
    expect(nationToFlagClass("UnknownNation")).toBeNull();
    expect(nationToFlagClass("XYZ")).toBeNull();
  });

  it("handles UK constituent countries with gb- prefix", () => {
    expect(nationToFlagClass("SCO")).toBe("fi fi-gb-sct");
    expect(nationToFlagClass("WAL")).toBe("fi fi-gb-wls");
    expect(nationToFlagClass("NIR")).toBe("fi fi-gb-nir");
    expect(nationToFlagClass("Scotland")).toBe("fi fi-gb-sct");
    expect(nationToFlagClass("Wales")).toBe("fi fi-gb-wls");
    expect(nationToFlagClass("Northern Ireland")).toBe("fi fi-gb-nir");
  });

  it("handles nations with special characters in name", () => {
    expect(nationToFlagClass("Côte d'Ivoire")).toBe("fi fi-ci");
    expect(nationToFlagClass("Curaçao")).toBe("fi fi-cw");
  });

  it("handles alternative names for same country", () => {
    // Both "Czech Republic" and "Czechia" map to CZ
    expect(nationToFlagClass("Czech Republic")).toBe("fi fi-cz");
    expect(nationToFlagClass("Czechia")).toBe("fi fi-cz");
    // Both "South Korea" and "Korea Republic" map to KR
    expect(nationToFlagClass("South Korea")).toBe("fi fi-kr");
    expect(nationToFlagClass("Korea Republic")).toBe("fi fi-kr");
  });

  it("returns lowercase ISO2 in flag class", () => {
    const result = nationToFlagClass("USA");
    expect(result).toBe("fi fi-us");
  });

  it("trims whitespace before lookup", () => {
    expect(nationToFlagClass("  Brazil  ")).toBe("fi fi-br");
  });

  it("handles DR Congo variants", () => {
    expect(nationToFlagClass("DR Congo")).toBe("fi fi-cd");
    expect(nationToFlagClass("Congo DR")).toBe("fi fi-cd");
  });
});
