import type { PlayerRow } from "@/lib/types";

export function blendScores(
  playerData: PlayerRow[],
  weight: number
): PlayerRow[] {
  if (playerData.length === 0) {
    return [];
  }
  const w = weight / 100;
  return playerData.map((row) => {
    const qIp = (row.quality_score_ip as number) ?? 0;
    const vIp = (row.value_score_ip as number) ?? 0;
    const qOp = (row.quality_score_op as number) ?? 0;
    const vOp = (row.value_score_op as number) ?? 0;
    return {
      ...row,
      quality_score: w * qIp + (1 - w) * qOp,
      value_score: w * vIp + (1 - w) * vOp,
    };
  });
}
