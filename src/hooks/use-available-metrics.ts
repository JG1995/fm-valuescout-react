import { useCallback, useEffect, useState } from "react";
import { getAvailableMetrics } from "@/lib/tauri";

export function useAvailableMetrics() {
  const [availableMetrics, setAvailableMetrics] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const fetchMetrics = useCallback(async () => {
    try {
      const am = await getAvailableMetrics();
      setAvailableMetrics(am);
      setError(null);
      return am;
    } catch (e) {
      setError(`Failed to load available metrics: ${String(e)}`);
      return [];
    }
  }, []);

  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  return { availableMetrics, error, fetchMetrics };
}
