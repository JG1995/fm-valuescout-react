import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  Save,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { blendScores } from "@/features/scouting-view/utils/blending";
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

type Priority = "1st" | "2nd" | "3rd" | "4th" | null;

const PRIORITY_OPTIONS: { label: string; value: string }[] = [
  { label: "\u2014", value: "" },
  { label: "1st", value: "1st" },
  { label: "2nd", value: "2nd" },
  { label: "3rd", value: "3rd" },
  { label: "4th", value: "4th" },
];

function setPick(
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

function clearPlayer(picks: NodePicks, uid: number): NodePicks {
  return {
    ...picks,
    first: picks.first?.uid === uid ? null : picks.first,
    second: picks.second?.uid === uid ? null : picks.second,
    third: picks.third?.uid === uid ? null : picks.third,
    fourth: picks.fourth?.uid === uid ? null : picks.fourth,
  };
}

function buildBasePicks(nodes: Tactic["nodes"]): Record<string, NodePicks> {
  const picks: Record<string, NodePicks> = {};
  for (const node of nodes) {
    picks[node.id] = defaultPicks(
      node.id,
      node.in_possession.resolved_position
    );
  }
  return picks;
}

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

function PlayerRowView({
  row,
  picks,
  onPriorityChange,
}: {
  row: PlayerRow;
  picks: NodePicks | undefined;
  onPriorityChange: (player: PlayerRow, value: string) => void;
}) {
  const currentPriority = getPlayerPriority(picks, row.uid);
  const initials = row.name
    .split(" ")
    .map((s) => s[0])
    .join("")
    .slice(0, 2);

  return (
    <tr
      className={`border-[#242928] border-b transition-colors hover:bg-[#191c1b] ${
        currentPriority ? "border-l-2 border-l-[#00FF88]/50 bg-[#00FF88]/5" : ""
      }`}
    >
      <td className="px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#242928] bg-[#0B0E0D]">
            <span className="font-medium text-[#849585] text-[11px]">
              {initials}
            </span>
          </div>
          <span className="font-medium text-[#E1E3E1] text-sm">{row.name}</span>
        </div>
      </td>
      <td className="px-4 py-2.5 text-[#B9CBB9] text-sm">{row.age}</td>
      <td className="px-4 py-2.5 text-[#B9CBB9] text-sm">{row.club}</td>
      <td className="px-4 py-2.5 text-right">
        <span className="inline-flex items-center rounded border border-[#00FF88]/30 bg-[#00FF88]/10 px-2 py-0.5 font-bold text-[#E1E3E1] text-[12px] tabular-nums">
          {row.quality_score.toFixed(1)}
        </span>
      </td>
      <td className="px-4 py-2.5 text-center">
        <select
          className="cursor-pointer rounded border border-[#242928] bg-[#0B0E0D] px-2 py-1 text-[#B9CBB9] text-xs outline-none transition-colors focus:border-[#00FF88]/50"
          onChange={(e) => onPriorityChange(row, e.target.value)}
          value={currentPriority ?? ""}
        >
          {PRIORITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </td>
    </tr>
  );
}

function OptimizerWarningModal({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    if (!open) {
      return;
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: backdrop layer
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: backdrop layer
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape handled via keydown listener
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-sm rounded-lg border border-[#242928] bg-[#0B0E0D] p-6 shadow-2xl">
        <button
          className="absolute top-4 right-4 rounded-md p-1 text-[#849585] transition-colors hover:text-[#E1E3E1]"
          onClick={onClose}
          type="button"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="space-y-1">
          <h2 className="font-semibold text-[#E1E3E1] text-[18px] leading-tight tracking-tight">
            Overwrite 1st Choices?
          </h2>
          <p className="text-[#B9CBB9] text-sm">
            This will replace all 1st-choice selections with the
            optimizer&apos;s results. Your 2nd, 3rd, and 4th priority picks will
            be preserved.
          </p>
        </div>
        <div className="mt-6 flex gap-3">
          <button
            className="flex-1 cursor-pointer rounded-md border border-[#242928] px-4 py-2 font-bold text-[#849585] text-xs uppercase tracking-widest transition-colors hover:text-[#E1E3E1]"
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="flex-1 cursor-pointer rounded-md bg-[#00FF88] px-4 py-2 font-bold text-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90"
            onClick={onConfirm}
            type="button"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}

function getPlayerPriority(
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

function playerPickFromRow(row: PlayerRow): PlayerPick {
  return {
    uid: row.uid,
    name: row.name,
    club: row.club,
    quality_score: row.quality_score,
  };
}

function defaultPicks(nodeId: string, position: string): NodePicks {
  return {
    node_id: nodeId,
    position,
    first: null,
    second: null,
    third: null,
    fourth: null,
  };
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: page component with state management
export function StartingXIPage() {
  const navigate = useNavigate();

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
        const buffer = await getDualRoleScores({
          positions: [position],
          comparisonPool: "position",
          requireAllPositions: false,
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

        let updated = clearPlayer(current, player.uid);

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

  if (pageLoading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24">
        <Loader2 className="h-8 w-8 animate-spin text-[#00FF88]" />
        <p className="text-[#B9CBB9] text-sm">Loading tactic…</p>
      </div>
    );
  }

  if (pageError) {
    return (
      <div className="p-6">
        <div className="mb-6 flex items-center gap-3">
          <button
            className="rounded-md p-1 text-[#849585] transition-colors hover:text-[#E1E3E1]"
            onClick={() => navigate("/squad")}
            type="button"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="font-semibold text-[#E1E3E1] text-[24px] leading-tight tracking-tight">
            Set Starting XI
          </h1>
        </div>
        <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-[#242928] bg-[#191c1b] p-12">
          <AlertCircle className="h-8 w-8 text-[#FF4D4D]" />
          <p className="text-[#B9CBB9] text-sm">{pageError}</p>
        </div>
      </div>
    );
  }

  if (!tactic) {
    return null;
  }

  const positionLabel = selectedNode
    ? selectedNode.in_possession.resolved_position
    : "";

  return (
    <div className="flex h-[calc(100vh-0px)] flex-col">
      <div className="flex shrink-0 items-center justify-between border-[#242928] border-b px-6 py-4">
        <div className="flex items-center gap-3">
          <button
            className="rounded-md p-1 text-[#849585] transition-colors hover:text-[#E1E3E1]"
            onClick={() => navigate("/squad")}
            type="button"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="font-semibold text-[#E1E3E1] text-[24px] leading-tight tracking-tight">
              Set Starting XI
            </h1>
            <p className="text-[#B9CBB9] text-sm">
              {tactic.name || "Untitled"} &middot; {totalNodes}{" "}
              {totalNodes === 1 ? "position" : "positions"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="rounded-md border border-[#242928] px-3 py-1.5 font-bold text-[#849585] text-xs uppercase tracking-widest transition-colors hover:text-[#E1E3E1]"
            onClick={handleResetAll}
            type="button"
          >
            Reset All
          </button>
          <button
            className="flex items-center gap-1.5 rounded-md bg-[#00FF88] px-4 py-2 font-bold text-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90 disabled:opacity-40"
            disabled={saveState === "saving"}
            onClick={handleSave}
            type="button"
          >
            <Save className="h-3.5 w-3.5" />
            {saveState === "saving" && "Saving\u2026"}
            {saveState === "saved" && "Saved"}
            {saveState === "idle" && "Save Lineup"}
            {saveState === "error" && "Save Lineup"}
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="flex w-80 shrink-0 flex-col border-[#242928] border-r p-4">
          <div className="relative mb-4 aspect-[3/4] w-full overflow-hidden rounded-lg border border-[#242928] bg-[#0B0E0D]">
            <div
              className="absolute inset-0 opacity-[0.12]"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(0deg, transparent, transparent 19px, #849585 19px, #849585 20px), repeating-linear-gradient(90deg, transparent, transparent 19px, #849585 19px, #849585 20px)",
              }}
            />

            <div className="absolute top-0 right-0 bottom-0 left-0 rounded border-2 border-[#242928] opacity-50" />

            <div
              className="absolute top-1/2 left-0 h-px w-full bg-[#242928] opacity-50"
              style={{ transform: "translateY(-0.5px)" }}
            />

            <div
              className="absolute top-1/2 left-1/2 h-14 w-14 rounded-full border-2 border-[#242928] opacity-50"
              style={{ transform: "translate(-50%, -50%)" }}
            />

            <div
              className="absolute top-0 left-1/2 h-10 w-20 border-2 border-[#242928] border-t-0 opacity-50"
              style={{ transform: "translateX(-50%)" }}
            />

            <div
              className="absolute bottom-0 left-1/2 h-10 w-20 border-2 border-[#242928] border-b-0 opacity-50"
              style={{ transform: "translateX(-50%)" }}
            />

            {tactic.nodes.map((node, idx) => {
              const x = node.in_possession.x;
              const y = node.in_possession.y;
              const isActive = node.id === selectedNodeId;
              const picks = nodePicks[node.id];

              return (
                <button
                  className="absolute flex cursor-pointer flex-col items-center"
                  key={node.id}
                  onClick={() => handleNodeClick(node.id)}
                  style={{
                    left: `${x}%`,
                    top: `${y}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                  type="button"
                >
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-full border-2 font-bold text-[11px] ${
                      isActive
                        ? "border-[#00FF88] bg-[#00FF88] text-black shadow-[0_0_12px_rgba(0,255,136,0.4)]"
                        : "border-[#242928] bg-[#191c1b] text-[#849585] hover:border-[#00FF88]/40 hover:text-[#E1E3E1]"
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <span
                    className={`mt-0.5 font-bold text-[10px] uppercase tracking-widest ${
                      isActive ? "text-[#00FF88]" : "text-[#849585]"
                    }`}
                  >
                    {node.in_possession.resolved_position}
                  </span>
                  {picks?.first && (
                    <span className="mt-0.5 max-w-[64px] truncate font-medium text-[#00FF88] text-[10px]">
                      {picks.first.name}
                    </span>
                  )}
                  {picks?.second && (
                    <span className="max-w-[64px] truncate text-[#849585] text-[9px]">
                      {picks.second.name}
                    </span>
                  )}
                  {picks?.third && (
                    <span className="max-w-[64px] truncate text-[#849585] text-[8px] opacity-70">
                      {picks.third.name}
                    </span>
                  )}
                  {picks?.fourth && (
                    <span className="max-w-[64px] truncate text-[#849585] text-[8px] opacity-50">
                      {picks.fourth.name}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border border-[#242928] bg-[#191c1b] p-4">
            <span className="mb-3 block font-bold text-[#849585] text-[11px] uppercase tracking-widest">
              Summary
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded bg-[#0B0E0D] p-2.5 text-center">
                <span className="font-semibold text-[#00FF88] text-[20px] leading-tight">
                  {firstCount}
                </span>
                <span className="block text-[#849585] text-[10px] uppercase tracking-wider">
                  Starting XI
                </span>
              </div>
              <div className="rounded bg-[#0B0E0D] p-2.5 text-center">
                <span className="font-semibold text-[#E1E3E1] text-[20px] leading-tight">
                  {totalNodes}
                </span>
                <span className="block text-[#849585] text-[10px] uppercase tracking-wider">
                  Total Slots
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col p-4">
          {selectedNode ? (
            <>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-semibold text-[#E1E3E1] text-[16px] leading-tight tracking-tight">
                    {positionLabel}
                  </h2>
                  <p className="text-[#849585] text-xs">
                    {tableFetchStatus === "results"
                      ? `${playerData.length} ${playerData.length === 1 ? "player" : "players"} eligible`
                      : ""}
                  </p>
                </div>
                <button
                  className="flex items-center gap-1 rounded-md p-1.5 text-[#849585] text-xs transition-colors hover:text-[#E1E3E1]"
                  onClick={handleResetNode}
                  type="button"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear picks
                </button>
              </div>

              {tableFetchStatus === "loading" && (
                <div className="flex flex-1 items-center justify-center gap-2">
                  <Loader2 className="h-5 w-5 animate-spin text-[#00FF88]" />
                  <span className="text-[#B9CBB9] text-sm">
                    Loading players…
                  </span>
                </div>
              )}

              {tableFetchStatus === "error" && (
                <div className="flex flex-1 items-start pt-8">
                  <div className="rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4">
                    <p className="text-[#E1E3E1] text-sm">{tableError}</p>
                  </div>
                </div>
              )}

              {tableFetchStatus === "no-data" && (
                <div className="flex flex-1 flex-col items-center justify-center gap-3">
                  <AlertCircle className="h-8 w-8 text-[#849585]" />
                  <p className="text-[#B9CBB9] text-sm">
                    {tableError ||
                      `No squad players eligible for ${positionLabel}.`}
                  </p>
                </div>
              )}

              {tableFetchStatus === "results" && (
                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="overflow-auto rounded-lg border border-[#242928]">
                    <table className="w-full">
                      <thead>
                        <tr className="sticky top-0 border-[#242928] border-b bg-[#191c1b]">
                          <th className="px-4 py-3 text-left font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                            Player
                          </th>
                          <th className="px-4 py-3 text-left font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                            Age
                          </th>
                          <th className="px-4 py-3 text-left font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                            Club
                          </th>
                          <th className="px-4 py-3 text-right font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                            Quality
                          </th>
                          <th className="px-4 py-3 text-center font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                            Priority
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {playerData.map((row) => (
                          <PlayerRowView
                            key={row.uid}
                            onPriorityChange={handlePriorityChange}
                            picks={
                              selectedNodeId
                                ? nodePicks[selectedNodeId]
                                : undefined
                            }
                            row={row}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
              <User className="h-10 w-10 text-[#849585]" />
              <p className="text-[#B9CBB9] text-sm">
                Click a position on the pitch to view eligible players.
              </p>
            </div>
          )}

          <div className="mt-auto shrink-0 border-[#242928] border-t pt-4">
            {optimizerError && (
              <div className="mb-3 rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-3">
                <p className="text-[#E1E3E1] text-xs">{optimizerError}</p>
              </div>
            )}
            <button
              className="flex w-full items-center justify-center gap-2 rounded-md border border-[#00FF88]/30 bg-[#00FF88]/10 px-4 py-2.5 font-bold text-[#00FF88] text-xs uppercase tracking-widest transition-colors hover:bg-[#00FF88]/20 disabled:opacity-50"
              disabled={optimizerLoading || !tactic}
              onClick={() => setOptimizerWarningOpen(true)}
              type="button"
            >
              {optimizerLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Optimizing…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Run Lineup Optimizer
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <OptimizerWarningModal
        onClose={() => setOptimizerWarningOpen(false)}
        onConfirm={handleOptimize}
        open={optimizerWarningOpen}
      />
    </div>
  );
}

export const Component = StartingXIPage;
