import { useEffect, useState } from "react";
import type { ArchetypeOption } from "@/features/scouting-view/types";
import { deserializePlayerData } from "@/lib/arrow";
import { getDualRoleScores } from "@/lib/tauri";
import type { PlayerRow } from "@/lib/types";

export function useDualRoleScores({
  selectedIP,
  selectedOP,
  ipPositions,
  oopPositions,
  positionMatchMode,
  comparisonPool,
  displayColumns,
}: {
  selectedIP: ArchetypeOption | null;
  selectedOP: ArchetypeOption | null;
  ipPositions: string[];
  oopPositions: string[];
  positionMatchMode: "any" | "all";
  comparisonPool: string;
  displayColumns: string[] | null;
}) {
  const [playerData, setPlayerData] = useState<PlayerRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fetchStatus, setFetchStatus] = useState<
    "idle" | "no-data" | "results" | "error"
  >("idle");

  useEffect(() => {
    const positions = [...new Set([...ipPositions, ...oopPositions])];
    if (positions.length === 0) {
      setPlayerData([]);
      setFetchStatus("idle");
      return;
    }

    if (!(selectedIP || selectedOP)) {
      setPlayerData([]);
      setFetchStatus("idle");
      return;
    }

    const ip = selectedIP;
    const op = selectedOP;
    let cancelled = false;

    function handleFetchError(err: unknown) {
      const msg = String(err);
      if (msg.includes("No data imported")) {
        setFetchStatus("no-data");
        setError("No data imported yet. Go to the import page first.");
      } else {
        setFetchStatus("error");
        setError(msg);
      }
    }

    async function fetchData() {
      setLoading(true);
      setError("");

      try {
        const buffer = await getDualRoleScores({
          positions,
          comparisonPool,
          requireAllPositions: positionMatchMode === "all",
          ipArchetype: ip?.name,
          ipPhase: ip?.phase,
          opArchetype: op?.name,
          opPhase: op?.phase,
          displayColumns: displayColumns ?? undefined,
        });
        if (cancelled) {
          return;
        }
        const rows = deserializePlayerData(buffer);
        setPlayerData(rows);
        setFetchStatus("results");
      } catch (err) {
        if (cancelled) {
          return;
        }
        handleFetchError(err);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchData();

    return () => {
      cancelled = true;
    };
  }, [
    selectedIP,
    selectedOP,
    ipPositions,
    oopPositions,
    positionMatchMode,
    comparisonPool,
    displayColumns,
  ]);

  return { playerData, loading, error, fetchStatus };
}
