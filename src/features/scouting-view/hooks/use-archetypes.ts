import { useEffect, useMemo, useRef, useState } from "react";
import type { ArchetypeOption } from "@/features/scouting-view/types";
import { getArchetypes } from "@/lib/tauri";
import type { Archetype } from "@/lib/types";

const POSITION_GROUP_ORDER = [
  "Goalkeeper",
  "Central Defender",
  "Full Back",
  "Wing Back",
  "Defensive Midfielder",
  "Central Midfielder",
  "Attacking Midfielder",
  "Wide Midfielder",
  "Winger",
  "Striker",
];

export function useArchetypes() {
  const [archetypes, setArchetypes] = useState<Archetype[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading"
  );
  const [error, setError] = useState("");
  const [selectedGroup, setSelectedGroup] = useState("");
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

  const positionGroups = useMemo(() => {
    const groups = [...new Set(archetypes.map((a) => a.position_group))];
    return groups.sort((a, b) => {
      const ai = POSITION_GROUP_ORDER.indexOf(a);
      const bi = POSITION_GROUP_ORDER.indexOf(b);
      if (ai === -1 && bi === -1) {
        return a.localeCompare(b);
      }
      if (ai === -1) {
        return 1;
      }
      if (bi === -1) {
        return -1;
      }
      return ai - bi;
    });
  }, [archetypes]);

  const ipOptions = useMemo(
    () =>
      archetypes
        .filter(
          (a) =>
            a.position_group === selectedGroup && a.phase === "In-Possession"
        )
        .map((a) => ({
          name: a.name,
          phase: a.phase,
          position_group: a.position_group,
          positions: a.positions,
          metrics: a.metrics,
          label: a.name,
        })),
    [archetypes, selectedGroup]
  );

  const opOptions = useMemo(
    () =>
      archetypes
        .filter(
          (a) =>
            a.position_group === selectedGroup &&
            a.phase === "Out-of-Possession"
        )
        .map((a) => ({
          name: a.name,
          phase: a.phase,
          position_group: a.position_group,
          positions: a.positions,
          metrics: a.metrics,
          label: a.name,
        })),
    [archetypes, selectedGroup]
  );

  function handleGroupChange(group: string) {
    setSelectedGroup(group);
    setSelectedIP(null);
    setSelectedOP(null);
  }

  return {
    archetypes,
    positionGroups,
    ipOptions,
    opOptions,
    selectedGroup,
    handleGroupChange,
    selectedIP,
    setSelectedIP,
    selectedOP,
    setSelectedOP,
    status,
    error,
  };
}
