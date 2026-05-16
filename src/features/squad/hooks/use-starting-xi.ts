import { useCallback, useEffect, useMemo, useState } from "react";
import { deserializePlayerData } from "@/lib/arrow";
import {
  getDualRoleScores,
  getSquadConfig,
  getTactics,
  loadStartingXi,
  optimizeLineup,
  saveStartingXi,
} from "@/lib/tauri";
import type {
  NodePicks,
  PlayerPick,
  PlayerRow,
  SavedLineup,
  Tactic,
} from "@/lib/types";
import { blendScores } from "@/util/blending";
import type { Priority } from "../utils/lineup-picks";
import {
  buildBasePicks,
  clearPlayer,
  defaultPicks,
  playerPickFromRow,
  setPick,
} from "../utils/lineup-picks";

async function loadPageData(
  setTactic: (t: Tactic) => void,
  setNodePicks: (p: Record<string, NodePicks>) => void,
  setPageError: (e: string) => void,
  cancelled: () => boolean
): Promise<void> {
  const config = await getSquadConfig();
  if (!config.selected_tactic_id) {
    setPageError(
      "No tactic selected. Choose a tactic from the Squad Hub first."
    );
    return;
  }

  const allTactics = await getTactics();
  const found = allTactics.find((t) => t.id === config.selected_tactic_id);
  if (!found) {
    setPageError("Selected tactic not found.");
    return;
  }
  if (cancelled()) {
    return;
  }

  setTactic(found);
  const picks = buildBasePicks(found.nodes);

  try {
    const saved = await loadStartingXi(found.id);
    if (saved && !cancelled()) {
      for (const sp of saved.nodes) {
        if (picks[sp.node_id]) {
          picks[sp.node_id] = sp;
        }
      }
    }
  } catch {
    /* No saved lineup yet */
  }

  if (!cancelled()) {
    setNodePicks(picks);
  }
}

export function useStartingXi() {
  const [tactic, setTactic] = useState<Tactic | null>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [nodePicks, setNodePicks] = useState<Record<string, NodePicks>>({});

  const [playerData, setPlayerData] = useState<PlayerRow[]>([]);
  const [tableError, setTableError] = useState("");
  const [tableFetchStatus, setTableFetchStatus] = useState<
    "idle" | "loading" | "results" | "no-data" | "error"
  >("idle");

  const [saveState, setSaveState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");

  const [optimizerWarningOpen, setOptimizerWarningOpen] = useState(false);
  const [optimizerLoading, setOptimizerLoading] = useState(false);
  const [optimizerError, setOptimizerError] = useState("");

  const selectedNode = useMemo(
    () =>
      selectedNodeId
        ? (tactic?.nodes.find((n) => n.id === selectedNodeId) ?? null)
        : null,
    [selectedNodeId, tactic]
  );

  const firstCount = useMemo(
    () => Object.values(nodePicks).filter((p) => p.first !== null).length,
    [nodePicks]
  );

  const totalNodes = tactic?.nodes.length ?? 0;

  useEffect(() => {
    let cancelled = false;

    loadPageData(setTactic, setNodePicks, setPageError, () => cancelled)
      .catch((e) => {
        if (!cancelled) {
          setPageError(String(e));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setPageLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const fetchPlayersForNode = useCallback(
    async (nodeId: string) => {
      const node = tactic?.nodes.find((n) => n.id === nodeId);
      if (!node) {
        return;
      }

      const position = node.in_possession.resolved_position;
      const oopPosition = node.out_of_possession.resolved_position;
      const ipArch = node.in_possession.assigned_archetype;
      const opArch = node.out_of_possession.assigned_archetype;

      if (!(ipArch || opArch)) {
        setTableFetchStatus("no-data");
        setTableError(
          "This node has no archetype assigned. Assign one from the Tactics page."
        );
        setPlayerData([]);
        return;
      }

      setTableError("");
      setTableFetchStatus("loading");

      try {
        const positions = [position];
        if (oopPosition && oopPosition !== position) {
          positions.push(oopPosition);
        }

        const buffer = await getDualRoleScores({
          positions,
          comparisonPool: "position",
          requireAllPositions: positions.length > 1,
          ipArchetype: ipArch?.name,
          ipPhase: ipArch?.phase,
          opArchetype: opArch?.name,
          opPhase: opArch?.phase,
        });
        const rows = deserializePlayerData(buffer);

        const squadOnly = rows.filter((r) => r.source === 1);

        const hasOpArch = !!(opArch?.name && opArch?.phase);
        const weight = hasOpArch ? 50 : 100;
        const blended = blendScores(squadOnly, weight);

        blended.sort((a, b) => b.quality_score - a.quality_score);

        setPlayerData(blended);
        setTableFetchStatus(blended.length > 0 ? "results" : "no-data");
      } catch (e) {
        const msg = String(e);
        if (msg.includes("No data imported")) {
          setTableFetchStatus("no-data");
          setTableError("No squad data imported yet.");
        } else {
          setTableFetchStatus("error");
          setTableError(msg);
        }
        setPlayerData([]);
      } finally {
        /* fetch completed */
      }
    },
    [tactic]
  );

  const handleNodeClick = useCallback(
    (nodeId: string) => {
      if (nodeId === selectedNodeId) {
        return;
      }
      setSelectedNodeId(nodeId);
      setTableFetchStatus("loading");
      setPlayerData([]);
      setTableError("");
      fetchPlayersForNode(nodeId);
    },
    [selectedNodeId, fetchPlayersForNode]
  );

  const handlePriorityChange = useCallback(
    (player: PlayerRow, priorityValue: string) => {
      const nodeId = selectedNodeId;
      if (!nodeId) {
        return;
      }

      const priority: NonNullable<Priority> | null =
        priorityValue === "1st" ||
        priorityValue === "2nd" ||
        priorityValue === "3rd" ||
        priorityValue === "4th"
          ? (priorityValue as NonNullable<Priority>)
          : null;

      setNodePicks((prev) => {
        const current =
          prev[nodeId] ??
          defaultPicks(
            nodeId,
            selectedNode?.in_possession.resolved_position ?? ""
          );
        const pick = playerPickFromRow(player);

        let updated = clearPlayer(current, Number(player.uid));

        if (priority) {
          updated = setPick(updated, priority, pick);
        }

        return { ...prev, [nodeId]: updated };
      });
    },
    [selectedNodeId, selectedNode]
  );

  const handleSave = useCallback(async () => {
    if (!tactic) {
      return;
    }
    setSaveState("saving");
    try {
      const lineup: SavedLineup = {
        tactic_id: tactic.id,
        tactic_name: tactic.name,
        nodes: tactic.nodes.map(
          (n) =>
            nodePicks[n.id] ?? {
              node_id: n.id,
              position: n.in_possession.resolved_position,
              first: null,
              second: null,
              third: null,
              fourth: null,
            }
        ),
        updated_at: new Date().toISOString(),
      };
      await saveStartingXi(lineup);
      setSaveState("saved");
      setTimeout(() => setSaveState("idle"), 2000);
    } catch (e) {
      setSaveState("error");
      setPageError(String(e));
    }
  }, [tactic, nodePicks]);

  const handleOptimize = useCallback(async () => {
    if (!tactic) {
      return;
    }
    setOptimizerWarningOpen(false);
    setOptimizerLoading(true);
    setOptimizerError("");
    try {
      const result = await optimizeLineup(tactic.id);
      setNodePicks((prev) => {
        const next = { ...prev };
        for (const a of result.assignments) {
          if (next[a.node_id]) {
            const pick: PlayerPick = {
              uid: a.player_uid,
              name: a.player_name,
              club: a.player_club,
              quality_score: a.quality_score,
            };
            next[a.node_id] = {
              ...next[a.node_id],
              first: pick,
            };
          }
        }
        return next;
      });
    } catch (e) {
      setOptimizerError(String(e));
    } finally {
      setOptimizerLoading(false);
    }
  }, [tactic]);

  const handleResetNode = useCallback(() => {
    if (!(selectedNodeId && selectedNode)) {
      return;
    }
    setNodePicks((prev) => ({
      ...prev,
      [selectedNodeId]: defaultPicks(
        selectedNodeId,
        selectedNode.in_possession.resolved_position
      ),
    }));
  }, [selectedNodeId, selectedNode]);

  const handleResetAll = useCallback(() => {
    if (!tactic) {
      return;
    }
    const empty: Record<string, NodePicks> = {};
    for (const node of tactic.nodes) {
      empty[node.id] = defaultPicks(
        node.id,
        node.in_possession.resolved_position
      );
    }
    setNodePicks(empty);
  }, [tactic]);

  return {
    tactic,
    pageLoading,
    pageError,
    selectedNodeId,
    selectedNode,
    nodePicks,
    playerData,
    tableError,
    tableFetchStatus,
    saveState,
    optimizerWarningOpen,
    optimizerLoading,
    optimizerError,
    firstCount,
    totalNodes,
    setOptimizerWarningOpen,
    handleNodeClick,
    handlePriorityChange,
    handleSave,
    handleOptimize,
    handleResetNode,
    handleResetAll,
  };
}
