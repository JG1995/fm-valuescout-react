import { useMemo } from "react";
import { blendScores } from "@/features/scouting-view/utils/blending";
import type { PlayerRow } from "@/lib/types";

export function useBlendedScores(
  playerData: PlayerRow[],
  weight: number
): PlayerRow[] {
  return useMemo(() => blendScores(playerData, weight), [playerData, weight]);
}
