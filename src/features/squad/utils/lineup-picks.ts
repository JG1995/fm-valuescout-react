import type { NodePicks, PlayerPick, PlayerRow, Tactic } from "@/lib/types";

export type Priority = "1st" | "2nd" | "3rd" | "4th" | null;

export const PRIORITY_OPTIONS: { label: string; value: string }[] = [
  { label: "\u2014", value: "" },
  { label: "1st", value: "1st" },
  { label: "2nd", value: "2nd" },
  { label: "3rd", value: "3rd" },
  { label: "4th", value: "4th" },
];

export function setPick(
  picks: NodePicks,
  priority: NonNullable<Priority>,
  player: PlayerPick | null
): NodePicks {
  switch (priority) {
    case "1st":
      return { ...picks, first: player };
    case "2nd":
      return { ...picks, second: player };
    case "3rd":
      return { ...picks, third: player };
    case "4th":
      return { ...picks, fourth: player };
    default:
      return picks;
  }
}

export function surname(name: string): string {
  return name.split(" ").pop() ?? name;
}

export function clearPlayer(picks: NodePicks, uid: number): NodePicks {
  return {
    ...picks,
    first: picks.first?.uid === uid ? null : picks.first,
    second: picks.second?.uid === uid ? null : picks.second,
    third: picks.third?.uid === uid ? null : picks.third,
    fourth: picks.fourth?.uid === uid ? null : picks.fourth,
  };
}

export function buildBasePicks(
  nodes: Tactic["nodes"]
): Record<string, NodePicks> {
  const picks: Record<string, NodePicks> = {};
  for (const node of nodes) {
    picks[node.id] = defaultPicks(
      node.id,
      node.in_possession.resolved_position
    );
  }
  return picks;
}

export function getPlayerPriority(
  picks: NodePicks | undefined,
  uid: number
): Priority {
  if (!picks) {
    return null;
  }
  if (picks.first?.uid === uid) {
    return "1st";
  }
  if (picks.second?.uid === uid) {
    return "2nd";
  }
  if (picks.third?.uid === uid) {
    return "3rd";
  }
  if (picks.fourth?.uid === uid) {
    return "4th";
  }
  return null;
}

export function playerPickFromRow(row: PlayerRow): PlayerPick {
  return {
    uid: Number(row.uid),
    name: row.name,
    club: row.club,
    quality_score: row.quality_score,
  };
}

export function defaultPicks(nodeId: string, position: string): NodePicks {
  return {
    node_id: nodeId,
    position,
    first: null,
    second: null,
    third: null,
    fourth: null,
  };
}
