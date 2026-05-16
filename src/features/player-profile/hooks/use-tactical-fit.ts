import { useEffect, useState } from "react";
import { getPlayerTacticalFit } from "@/lib/tauri";
import type { TacticalFitData } from "@/lib/types";

export type { TacticalFitData } from "@/lib/types";

export function useTacticalFit(
  uid: number | null
): TacticalFitData & { loading: boolean } {
  const [data, setData] = useState<TacticalFitData>({
    fit: null,
    reason: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (uid == null) {
      setData({ fit: null, reason: null });
      setLoading(true);
      return;
    }

    let cancelled = false;

    getPlayerTacticalFit(uid)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setData({ fit: null, reason: "error" });
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [uid]);

  return { ...data, loading };
}
