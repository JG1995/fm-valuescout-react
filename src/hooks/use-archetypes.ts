import { useEffect, useMemo, useRef, useState } from "react";
import { getArchetypes } from "@/lib/tauri";
import type { Archetype } from "@/lib/types";

export function useArchetypes() {
  const [archetypes, setArchetypes] = useState<Archetype[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading"
  );
  const [error, setError] = useState("");
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (fetchedRef.current) {
      return;
    }
    fetchedRef.current = true;

    getArchetypes()
      .then((list) => {
        setArchetypes(list);
        setStatus("ready");
      })
      .catch((err) => {
        setError(String(err));
        setStatus("error");
      });
  }, []);

  const ipOptions = useMemo(
    () =>
      archetypes
        .filter((a) => a.phase === "In-Possession" || a.phase === "Both")
        .map((a) => ({
          name: a.name,
          phase: a.phase,
          positions: a.positions,
          metrics: a.metrics,
          provenance: a.provenance,
          source: a.source,
          label: a.name,
        })),
    [archetypes]
  );

  const opOptions = useMemo(
    () =>
      archetypes
        .filter((a) => a.phase === "Out-of-Possession" || a.phase === "Both")
        .map((a) => ({
          name: a.name,
          phase: a.phase,
          positions: a.positions,
          metrics: a.metrics,
          provenance: a.provenance,
          source: a.source,
          label: a.name,
        })),
    [archetypes]
  );

  return {
    archetypes,
    ipOptions,
    opOptions,
    status,
    error,
  };
}
