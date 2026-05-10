import { useEffect, useState } from "react";
import type { ArchetypeOption } from "@/features/scouting-view/types";
import { deserializePlayerData } from "@/lib/arrow";
import { getDualRoleScores } from "@/lib/tauri";
import type { PlayerRow } from "@/lib/types";

export function useDualRoleScores({
  selectedIP,
  selectedOP,
  comparisonPool,
  requireAllPositions,
}: {
  selectedIP: ArchetypeOption | null;
  selectedOP: ArchetypeOption | null;
  comparisonPool: string;
  requireAllPositions: boolean;
}) {
  const [playerData, setPlayerData] = useState<PlayerRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fetchStatus, setFetchStatus] = useState<
    "idle" | "no-data" | "results" | "error"
  >("idle");

  useEffect(() => {
    if (!(selectedIP || selectedOP)) {
      setPlayerData([]);
      setFetchStatus("idle");
      return;
    }

    const ip = selectedIP;
    const op = selectedOP;
    let cancelled = false;

    async function fetchData() {
      setLoading(true);
      setError("");

      try {
        const ipPositions = ip?.positions ?? [];
        const opPositions = op?.positions ?? [];
        const positions = [...new Set([...ipPositions, ...opPositions])];
        const buffer = await getDualRoleScores({
          positions,
          comparisonPool,
          requireAllPositions,
          ipArchetype: ip?.name,
          ipPhase: ip?.phase,
          opArchetype: op?.name,
          opPhase: op?.phase,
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
        const msg = String(err);
        if (msg.includes("No data imported")) {
          setFetchStatus("no-data");
          setError("No data imported yet. Go to the import page first.");
        } else {
          setFetchStatus("error");
          setError(msg);
        }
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
  }, [selectedIP, selectedOP, comparisonPool, requireAllPositions]);

  return { playerData, loading, error, fetchStatus };
}
