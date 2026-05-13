import { useCallback, useEffect, useMemo, useState } from "react";
import {
  deleteTactic as deleteTacticIpc,
  getArchetypesForPosition,
  getTactics,
  saveTactic as saveTacticIpc,
} from "@/lib/tauri";
import type { Archetype, FormationNode, PhaseData, Tactic } from "@/lib/types";

export type TacticalPhase = "In-Possession" | "Out-of-Possession";

let nodeCounter = 0;
function nextNodeId(): string {
  nodeCounter += 1;
  return `node-${Date.now()}-${nodeCounter}`;
}

function makePhaseData(x: number, y: number): PhaseData {
  return {
    x,
    y,
    resolved_position: resolvePositionClient(x, y),
    assigned_archetype: null,
  };
}

function getPhaseData(node: FormationNode, phase: TacticalPhase): PhaseData {
  return phase === "In-Possession"
    ? node.in_possession
    : node.out_of_possession;
}

function setPhaseData(
  node: FormationNode,
  phase: TacticalPhase,
  data: PhaseData
): FormationNode {
  return phase === "In-Possession"
    ? { ...node, in_possession: data }
    : { ...node, out_of_possession: data };
}

function newTactic(): Tactic {
  const gk = makePhaseData(50, 93);
  return {
    id: crypto.randomUUID(),
    name: "",
    nodes: [
      {
        id: nextNodeId(),
        in_possession: gk,
        out_of_possession: { ...gk },
      },
    ],
    created_at: "",
    updated_at: "",
  };
}

export const ALL_POSITIONS = [
  "GK",
  "D_R",
  "D_C",
  "D_L",
  "WB_R",
  "WB_L",
  "DM",
  "M_C",
  "M_L",
  "M_R",
  "AM_C",
  "AM_L",
  "AM_R",
  "ST",
] as const;

export type PositionLabel = (typeof ALL_POSITIONS)[number];

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: position lookup table is inherently a chain of zone checks
export function resolvePositionClient(x: number, y: number): string {
  const cx = Math.max(0, Math.min(100, x));
  const cy = Math.max(0, Math.min(100, y));

  if (cy < 15) {
    return "ST";
  }
  if (cy < 35) {
    if (cx < 33) {
      return "AM_L";
    }
    if (cx < 66) {
      return "AM_C";
    }
    return "AM_R";
  }
  if (cy < 55) {
    if (cx < 33) {
      return "M_L";
    }
    if (cx < 66) {
      return "M_C";
    }
    return "M_R";
  }
  if (cy < 75) {
    return "DM";
  }
  if (cy < 90) {
    if (cx < 20) {
      return "WB_L";
    }
    if (cx < 40) {
      return "D_L";
    }
    if (cx < 60) {
      return "D_C";
    }
    if (cx < 80) {
      return "D_R";
    }
    return "WB_R";
  }
  return "GK";
}

export function useTacticsEditor() {
  const [tactics, setTactics] = useState<Tactic[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingTactic, setEditingTactic] = useState<Tactic | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [nodeArchetypes, setNodeArchetypes] = useState<Archetype[]>([]);
  const [activePhase, setActivePhase] =
    useState<TacticalPhase>("In-Possession");

  const loadTactics = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getTactics();
      setTactics(list);
    } catch (e) {
      console.error("Failed to load tactics:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTactics();
  }, [loadTactics]);

  const createNew = useCallback(() => {
    const t = newTactic();
    setEditingTactic(t);
    setSelectedNodeId(t.nodes[0]?.id ?? null);
    setIsDirty(true);
  }, []);

  const selectTactic = useCallback(
    (id: string) => {
      const t = tactics.find((t) => t.id === id);
      if (t) {
        setEditingTactic(structuredClone(t));
        setSelectedNodeId(t.nodes[0]?.id ?? null);
        setIsDirty(false);
      }
    },
    [tactics]
  );

  const saveTactic = useCallback(async () => {
    if (!editingTactic) {
      return;
    }
    try {
      const saved = await saveTacticIpc(editingTactic);
      setEditingTactic(saved);
      setIsDirty(false);
      await loadTactics();
    } catch (e) {
      console.error("Failed to save tactic:", e);
    }
  }, [editingTactic, loadTactics]);

  const deleteTactic = useCallback(
    async (id: string) => {
      try {
        await deleteTacticIpc(id);
        if (editingTactic?.id === id) {
          setEditingTactic(null);
          setSelectedNodeId(null);
          setIsDirty(false);
        }
        await loadTactics();
      } catch (e) {
        console.error("Failed to delete tactic:", e);
      }
    },
    [editingTactic, loadTactics]
  );

  const renameTactic = useCallback((name: string) => {
    setEditingTactic((prev) => (prev ? { ...prev, name } : null));
    setIsDirty(true);
  }, []);

  const duplicateTactic = useCallback(
    (id: string) => {
      const original = tactics.find((t) => t.id === id);
      if (!original) {
        return;
      }
      const dup: Tactic = {
        ...structuredClone(original),
        id: crypto.randomUUID(),
        name: `${original.name} (Copy)`,
        nodes: original.nodes.map((n) => ({ ...n, id: nextNodeId() })),
      };
      setEditingTactic(dup);
      setSelectedNodeId(dup.nodes[0]?.id ?? null);
      setIsDirty(true);
    },
    [tactics]
  );

  const addNode = useCallback((x: number, y: number) => {
    setEditingTactic((prev) => {
      if (!prev) {
        return prev;
      }
      const pd = makePhaseData(x, y);
      const newNode: FormationNode = {
        id: nextNodeId(),
        in_possession: pd,
        out_of_possession: { ...pd },
      };
      return { ...prev, nodes: [...prev.nodes, newNode] };
    });
    setIsDirty(true);
  }, []);

  const updateNodePosition = useCallback(
    (nodeId: string, x: number, y: number) => {
      setEditingTactic((prev) => {
        if (!prev) {
          return prev;
        }
        return {
          ...prev,
          nodes: prev.nodes.map((n) => {
            if (n.id !== nodeId) {
              return n;
            }
            const pd = getPhaseData(n, activePhase);
            return setPhaseData(n, activePhase, {
              ...pd,
              x,
              y,
              resolved_position: resolvePositionClient(x, y),
            });
          }),
        };
      });
      setIsDirty(true);
    },
    [activePhase]
  );

  const removeNode = useCallback((nodeId: string) => {
    setEditingTactic((prev) => {
      if (!prev) {
        return prev;
      }
      return { ...prev, nodes: prev.nodes.filter((n) => n.id !== nodeId) };
    });
    setSelectedNodeId((prev) => (prev === nodeId ? null : prev));
    setIsDirty(true);
  }, []);

  const selectNode = useCallback((nodeId: string | null) => {
    setSelectedNodeId(nodeId);
  }, []);

  const assignArchetype = useCallback(
    (nodeId: string, archetype: Archetype | null) => {
      setEditingTactic((prev) => {
        if (!prev) {
          return prev;
        }
        return {
          ...prev,
          nodes: prev.nodes.map((n) => {
            if (n.id !== nodeId) {
              return n;
            }
            const pd = getPhaseData(n, activePhase);
            return setPhaseData(n, activePhase, {
              ...pd,
              assigned_archetype: archetype
                ? { name: archetype.name, phase: archetype.phase }
                : null,
            });
          }),
        };
      });
      setIsDirty(true);
    },
    [activePhase]
  );

  const selectedNode = useMemo(
    () => editingTactic?.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [editingTactic, selectedNodeId]
  );

  const activePhaseData = useMemo(
    () => (selectedNode ? getPhaseData(selectedNode, activePhase) : null),
    [selectedNode, activePhase]
  );

  useEffect(() => {
    if (!activePhaseData) {
      setNodeArchetypes([]);
      return;
    }
    let cancelled = false;
    getArchetypesForPosition(activePhaseData.resolved_position)
      .then((archs) => {
        if (!cancelled) {
          setNodeArchetypes(archs);
        }
      })
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [activePhaseData?.resolved_position, activePhaseData]);

  const archetypeWarning = useMemo(() => {
    if (!activePhaseData?.assigned_archetype || nodeArchetypes.length === 0) {
      return false;
    }
    const ref = activePhaseData.assigned_archetype;
    return !nodeArchetypes.some(
      (a) => a.name === ref.name && a.phase === ref.phase
    );
  }, [activePhaseData, nodeArchetypes]);

  const togglePhase = useCallback(() => {
    setActivePhase((prev) =>
      prev === "In-Possession" ? "Out-of-Possession" : "In-Possession"
    );
  }, []);

  return {
    tactics,
    loading,
    editingTactic,
    isDirty,
    selectedNodeId,
    selectedNode,
    nodeArchetypes,
    archetypeWarning,
    activePhase,
    loadTactics,
    createNew,
    selectTactic,
    saveTactic,
    deleteTactic,
    renameTactic,
    duplicateTactic,
    addNode,
    updateNodePosition,
    removeNode,
    selectNode,
    assignArchetype,
    togglePhase,
  };
}
