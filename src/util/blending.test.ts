import { describe, expect, it } from "vitest";
import type { PlayerRow } from "@/lib/types";
import { blendScores } from "./blending";

function makeRow(overrides: Partial<PlayerRow> = {}): PlayerRow {
  return {
    age: 25,
    appearances_start: 10,
    appearances_sub: 2,
    asking_price: null,
    club: "Test FC",
    division: "Test Division",
    league_multiplier: 1.0,
    name: "Test Player",
    nation: "Test Nation",
    positions: "ST",
    quality_score: 50,
    second_nation: "",
    source: 1,
    transfer_value: null,
    uid: 1,
    value_score: 50,
    quality_score_ip: 60,
    quality_score_op: 40,
    value_score_ip: 55,
    value_score_op: 35,
    ...overrides,
  };
}

describe("blendScores", () => {
  it("returns empty array for empty input", () => {
    expect(blendScores([], 50)).toEqual([]);
  });

  it("blends with weight 100 (full IP)", () => {
    const rows = [
      makeRow({
        quality_score_ip: 80,
        quality_score_op: 20,
        value_score_ip: 70,
        value_score_op: 30,
      }),
    ];
    const result = blendScores(rows, 100);
    expect(result[0].quality_score).toBe(80);
    expect(result[0].value_score).toBe(70);
  });

  it("blends with weight 0 (full OP)", () => {
    const rows = [
      makeRow({
        quality_score_ip: 80,
        quality_score_op: 20,
        value_score_ip: 70,
        value_score_op: 30,
      }),
    ];
    const result = blendScores(rows, 0);
    expect(result[0].quality_score).toBe(20);
    expect(result[0].value_score).toBe(30);
  });

  it("blends with weight 50 (equal mix)", () => {
    const rows = [
      makeRow({
        quality_score_ip: 80,
        quality_score_op: 20,
        value_score_ip: 70,
        value_score_op: 30,
      }),
    ];
    const result = blendScores(rows, 50);
    expect(result[0].quality_score).toBe(50);
    expect(result[0].value_score).toBe(50);
  });

  it("blends with weight 75 (75% IP, 25% OP)", () => {
    const rows = [
      makeRow({
        quality_score_ip: 100,
        quality_score_op: 0,
        value_score_ip: 100,
        value_score_op: 0,
      }),
    ];
    const result = blendScores(rows, 75);
    expect(result[0].quality_score).toBe(75);
    expect(result[0].value_score).toBe(75);
  });

  it("preserves other row properties", () => {
    const rows = [makeRow({ name: "Erling Haaland", uid: 99 })];
    const result = blendScores(rows, 50);
    expect(result[0].name).toBe("Erling Haaland");
    expect(result[0].uid).toBe(99);
  });

  it("handles multiple rows", () => {
    const rows = [
      makeRow({
        uid: 1,
        quality_score_ip: 90,
        quality_score_op: 10,
        value_score_ip: 80,
        value_score_op: 20,
      }),
      makeRow({
        uid: 2,
        quality_score_ip: 60,
        quality_score_op: 40,
        value_score_ip: 50,
        value_score_op: 50,
      }),
    ];
    const result = blendScores(rows, 50);
    expect(result).toHaveLength(2);
    expect(result[0].quality_score).toBe(50);
    expect(result[1].quality_score).toBe(50);
  });

  it("treats null IP/OP scores as 0", () => {
    const rows = [
      makeRow({
        quality_score_ip: null,
        quality_score_op: 100,
        value_score_ip: null,
        value_score_op: 100,
      } as unknown as PlayerRow),
    ];
    const result = blendScores(rows, 50);
    expect(result[0].quality_score).toBe(50);
    expect(result[0].value_score).toBe(50);
  });

  it("does not mutate original rows", () => {
    const rows = [
      makeRow({
        quality_score_ip: 80,
        quality_score_op: 20,
        value_score_ip: 70,
        value_score_op: 30,
      }),
    ];
    const originalScore = rows[0].quality_score;
    blendScores(rows, 50);
    expect(rows[0].quality_score).toBe(originalScore);
  });

  it("is idempotent: blending with same weight twice produces same result", () => {
    const rows = [
      makeRow({
        quality_score_ip: 80,
        quality_score_op: 20,
        value_score_ip: 70,
        value_score_op: 30,
      }),
    ];
    const first = blendScores(rows, 50);
    const second = blendScores(first, 50);
    // Second blend uses the blended scores as IP/OP, so this tests the function's behavior
    // with already-blended data — the result should be the same since IP and OP are equal
    expect(second[0].quality_score).toBe(first[0].quality_score);
    expect(second[0].value_score).toBe(first[0].value_score);
  });
});
