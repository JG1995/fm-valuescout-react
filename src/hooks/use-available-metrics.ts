import { useCallback, useEffect, useState } from "react";
import { getAvailableMetrics } from "@/lib/tauri";

export function useAvailableMetrics() {
  const [availableMetrics, setAvailableMetrics] = useState<string[]>([]);

  const fetchMetrics = useCallback(async () => {
    const am = await getAvailableMetrics();
    setAvailableMetrics(am);
    return am;
  }, []);

  useEffect(() => {
    fetchMetrics().catch(() => {
      /* metrics unavailable */
    });
  }, [fetchMetrics]);

  return { availableMetrics, fetchMetrics };
}
