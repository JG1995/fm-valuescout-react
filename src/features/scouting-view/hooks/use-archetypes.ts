import { useEffect, useMemo, useRef, useState } from "react";
import type { ArchetypeOption } from "@/features/scouting-view/types";
import { getArchetypes } from "@/lib/tauri";
import type { Archetype } from "@/lib/types";

export function useArchetypes() {
  const [archetypes, setArchetypes] = useState<Archetype[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading"
  );
  const [error, setError] = useState("");
  const [selectedIP, setSelectedIP] = useState<ArchetypeOption | null>(null);
  const [selectedOP, setSelectedOP] = useState<ArchetypeOption | null>(null);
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
        .filter((a) => a.phase === "In-Possession")
        .map((a) => ({
          name: a.name,
          phase: a.phase,
          positions: a.positions,
          metrics: a.metrics,
          label: a.name,
        })),
    [archetypes]
  );

  const opOptions = useMemo(
    () =>
      archetypes
        .filter((a) => a.phase === "Out-of-Possession")
        .map((a) => ({
          name: a.name,
          phase: a.phase,
          positions: a.positions,
          metrics: a.metrics,
          label: a.name,
        })),
    [archetypes]
  );

  return {
    archetypes,
    ipOptions,
    opOptions,
    selectedIP,
    setSelectedIP,
    selectedOP,
    setSelectedOP,
    status,
    error,
  };
}
