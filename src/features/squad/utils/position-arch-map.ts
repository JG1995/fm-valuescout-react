import type { Tactic } from "@/lib/types";
import type { PositionArch } from "../types";

export function buildPositionArchMap(
  tactic: Tactic
): Map<string, PositionArch> {
  const map = new Map<string, PositionArch>();
  for (const node of tactic.nodes) {
    const pos = node.in_possession.resolved_position;
    if (map.has(pos)) {
      continue;
    }
    const ip = node.in_possession.assigned_archetype;
    const op = node.out_of_possession.assigned_archetype;
    if (!(ip || op)) {
      continue;
    }
    map.set(pos, {
      ipArch: ip?.name ?? null,
      ipPhase: ip?.phase ?? null,
      ipPosition: node.in_possession.resolved_position,
      oopPosition: node.out_of_possession.resolved_position,
      opArch: op?.name ?? null,
      opPhase: op?.phase ?? null,
    });
  }
  return map;
}
