import { useCallback, useEffect, useState } from "react";
import { getSquadConfig, optimizeLineup } from "@/lib/tauri";
import type { OptimizedLineup } from "@/lib/types";

export function useSquadLineup() {
  const [result, setResult] = useState<OptimizedLineup | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const runOptimizer = useCallback(async (tacticId: string) => {
    setLoading(true);
    setError("");
    try {
      const r = await optimizeLineup(tacticId);
      setResult(r);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    getSquadConfig()
      .then((config) => {
        if (!config.selected_tactic_id) {
          setError(
            "No tactic selected. Choose a tactic from the Squad hub first."
          );
          setLoading(false);
          return;
        }
        return runOptimizer(config.selected_tactic_id);
      })
      .catch((e) => {
        setError(String(e));
        setLoading(false);
      });
  }, [runOptimizer]);

  return { result, loading, error };
}
