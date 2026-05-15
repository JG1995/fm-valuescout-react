import { useEffect, useState } from "react";
import type { ArchetypeOption } from "@/features/scouting-view/types";
import { deserializePlayerData } from "@/lib/arrow";
import { getDualRoleScores } from "@/lib/tauri";
import type { PlayerRow } from "@/lib/types";

export function useDualRoleScores({
  selectedIP,
  selectedOP,
  selectedPositions,
  comparisonPool,
  displayColumns,
}: {
  selectedIP: ArchetypeOption | null;
  selectedOP: ArchetypeOption | null;
  selectedPositions: string[];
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
    if (selectedPositions.length === 0) {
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
          positions: selectedPositions,
          comparisonPool,
          requireAllPositions: false,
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
    selectedPositions,
    comparisonPool,
    displayColumns,
  ]);

  return { playerData, loading, error, fetchStatus };
}
