import { useMemo } from "react";
import type { PlayerRow } from "@/lib/types";
import { blendScores } from "@/util/blending";

export function useBlendedScores(
  playerData: PlayerRow[],
  weight: number
): PlayerRow[] {
  return useMemo(() => blendScores(playerData, weight), [playerData, weight]);
}
