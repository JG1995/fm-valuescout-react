import { AlertCircle, ChevronDown } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import PlayerTable from "@/features/scouting-view/player-table";
import Podium from "@/features/scouting-view/podium";
import { deserializePlayerData } from "@/lib/arrow";
import { getArchetypes, getDualRoleScores } from "@/lib/tauri";
import type { Archetype, PlayerRow } from "@/lib/types";

type Status = "loading" | "ready" | "no-data" | "results" | "error";

interface ArchetypeOption {
  label: string;
  metrics: { metric_name: string; weight: number }[];
  name: string;
  phase: string;
  position_group: string;
  positions: string[];
}

export function TransfersPage() {
  const [status, setStatus] = useState<Status>("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [archetypes, setArchetypes] = useState<Archetype[]>([]);
  const [selectedGroup, setSelectedGroup] = useState("");
  const [selectedInPossession, setSelectedInPossession] =
    useState<ArchetypeOption | null>(null);
  const [selectedOutPossession, setSelectedOutPossession] =
    useState<ArchetypeOption | null>(null);
  const [comparisonPool, setComparisonPool] = useState("position");
  const [weight, setWeight] = useState(50);
  const [searchLoading, setSearchLoading] = useState(false);
  const [playerData, setPlayerData] = useState<PlayerRow[]>([]);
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
        setErrorMessage(String(err));
        setStatus("error");
      });
  }, []);

  const positionGroups = useMemo(() => {
    const order = [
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
    const groups = [...new Set(archetypes.map((a) => a.position_group))];
    return groups.sort((a, b) => {
      const ai = order.indexOf(a);
      const bi = order.indexOf(b);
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

  const ipOptions: ArchetypeOption[] = useMemo(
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

  const opOptions: ArchetypeOption[] = useMemo(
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

  const blendedData = useMemo<PlayerRow[]>(() => {
    if (playerData.length === 0) {
      return [];
    }
    return playerData.map((row) => {
      const qIp = (row.quality_score_ip as number) ?? 0;
      const vIp = (row.value_score_ip as number) ?? 0;
      const qOp = (row.quality_score_op as number) ?? 0;
      const vOp = (row.value_score_op as number) ?? 0;
      const w = weight / 100;
      return {
        ...row,
        quality_score: w * qIp + (1 - w) * qOp,
        value_score: w * vIp + (1 - w) * vOp,
      };
    });
  }, [playerData, weight]);

  useEffect(() => {
    if (!(selectedInPossession || selectedOutPossession)) {
      setPlayerData([]);
      return;
    }

    const ip = selectedInPossession;
    const op = selectedOutPossession;
    let cancelled = false;

    async function fetchData() {
      setSearchLoading(true);
      setErrorMessage("");

      try {
        const positions = (ip ?? op)?.positions ?? [];
        const buffer = await getDualRoleScores({
          positions,
          comparisonPool,
          ipArchetype: ip?.name,
          ipPhase: ip?.phase,
          ipPositionGroup: ip?.position_group,
          opArchetype: op?.name,
          opPhase: op?.phase,
          opPositionGroup: op?.position_group,
        });
        if (cancelled) {
          return;
        }
        const rows = deserializePlayerData(buffer);
        setPlayerData(rows);
        setStatus("results");
      } catch (err) {
        if (cancelled) {
          return;
        }
        const msg = String(err);
        if (msg.includes("No data imported")) {
          setStatus("no-data");
          setErrorMessage("No data imported yet. Go to the import page first.");
        } else {
          setStatus("error");
          setErrorMessage(msg);
        }
      } finally {
        if (!cancelled) {
          setSearchLoading(false);
        }
      }
    }

    fetchData();

    return () => {
      cancelled = true;
    };
  }, [selectedInPossession, selectedOutPossession, comparisonPool]);

  const selectClass =
    "rounded-md border border-[#242928] bg-[#1A1F1E] px-3 py-2 text-[#E1E3E1] text-sm outline-none transition-colors focus:border-[#00FF88]/50 appearance-none w-full pr-8";

  const podiumName = [selectedInPossession?.label, selectedOutPossession?.label]
    .filter(Boolean)
    .join(" / ");

  return (
    <div className="flex h-full flex-col overflow-hidden p-6">
      <div className="flex justify-between gap-6">
        <div>
          <h1 className="font-semibold text-[#E1E3E1] text-[24px] leading-tight tracking-tight">
            Transfers
          </h1>

          <div className="mt-6 flex flex-wrap items-end gap-3">
            {/* Position Group Dropdown */}
            <div className="relative w-44">
              <label
                className="block pb-1 font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest"
                htmlFor="position-group-select"
              >
                Position Group
              </label>
              <select
                className={selectClass}
                disabled={status === "loading"}
                id="position-group-select"
                onChange={(e) => {
                  setSelectedGroup(e.target.value);
                  setSelectedInPossession(null);
                  setSelectedOutPossession(null);
                }}
                value={selectedGroup}
              >
                <option value="">All groups</option>
                {positionGroups.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 bottom-2.5 h-4 w-4 -translate-y-1/2 text-[#849585]" />
            </div>

            {/* In-Possession Archetype Dropdown */}
            <div className="relative w-56">
              <label
                className="block pb-1 font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest"
                htmlFor="ip-archetype-select"
              >
                In-Possession
              </label>
              <select
                className={selectClass}
                disabled={!selectedGroup || ipOptions.length === 0}
                id="ip-archetype-select"
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setSelectedInPossession(ipOptions[idx] ?? null);
                }}
                value={
                  selectedInPossession
                    ? ipOptions.indexOf(selectedInPossession)
                    : ""
                }
              >
                <option value="">Select archetype</option>
                {ipOptions.map((o, i) => (
                  <option key={o.name} value={i}>
                    {o.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 bottom-2.5 h-4 w-4 -translate-y-1/2 text-[#849585]" />
            </div>

            {/* Out-of-Possession Archetype Dropdown */}
            <div className="relative w-56">
              <label
                className="block pb-1 font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest"
                htmlFor="op-archetype-select"
              >
                Out-of-Possession
              </label>
              <select
                className={selectClass}
                disabled={!selectedGroup || opOptions.length === 0}
                id="op-archetype-select"
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setSelectedOutPossession(opOptions[idx] ?? null);
                }}
                value={
                  selectedOutPossession
                    ? opOptions.indexOf(selectedOutPossession)
                    : ""
                }
              >
                <option value="">Select archetype</option>
                {opOptions.map((o, i) => (
                  <option key={o.name} value={i}>
                    {o.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 bottom-2.5 h-4 w-4 -translate-y-1/2 text-[#849585]" />
            </div>

            {/* Weight Slider */}
            <div className="flex flex-col gap-1">
              <span className="block pb-1 font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest">
                Weight
              </span>
              <div className="flex h-7 w-44 items-center gap-2">
                <span className="shrink-0 text-[#849585] text-[10px] uppercase leading-none tracking-wider">
                  IP
                </span>
                <input
                  className="h-1 w-full cursor-pointer appearance-none rounded-full bg-[#242928] accent-[#00FF88]"
                  max="100"
                  min="0"
                  onChange={(e) => setWeight(Number(e.target.value))}
                  type="range"
                  value={weight}
                />
                <span className="shrink-0 text-[#849585] text-[10px] uppercase leading-none tracking-wider">
                  OP
                </span>
              </div>
            </div>

            {/* Comparison Pool Toggle */}
            <div className="flex flex-col gap-1">
              <span className="font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest">
                Compare vs
              </span>
              <button
                aria-checked={comparisonPool === "position"}
                className="relative h-7 w-44 rounded-full bg-[#1A1F1E] ring-1 ring-[#242928]"
                disabled={archetypes.length === 0}
                onClick={() =>
                  setComparisonPool(
                    comparisonPool === "position" ? "all" : "position"
                  )
                }
                role="switch"
                type="button"
              >
                <span
                  className={`absolute top-1 h-5 w-20 rounded-full bg-[#00FF88] transition-all duration-200 ${
                    comparisonPool === "position"
                      ? "left-1"
                      : "left-[calc(100%-84px)]"
                  }`}
                />
                <span className="absolute inset-0 flex items-center justify-between px-3 font-semibold text-[11px] uppercase tracking-wide">
                  <span
                    className={
                      comparisonPool === "position"
                        ? "text-black"
                        : "text-[#849585]"
                    }
                  >
                    Position
                  </span>
                  <span
                    className={
                      comparisonPool === "all" ? "text-black" : "text-[#849585]"
                    }
                  >
                    All
                  </span>
                </span>
              </button>
            </div>
          </div>
        </div>

        {status === "results" && blendedData.length > 0 && (
          <div className="shrink-0">
            <Podium archetypeName={podiumName} players={blendedData} />
          </div>
        )}
      </div>

      {/* Feedback states */}
      {status === "loading" && (
        <p className="mt-6 text-[#B9CBB9] text-sm">Loading archetypes…</p>
      )}

      {status === "no-data" && (
        <div className="mt-6 flex items-center gap-2 rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4">
          <AlertCircle className="h-5 w-5 text-[#FF4D4D]" />
          <p className="text-[#E1E3E1] text-sm">{errorMessage}</p>
        </div>
      )}

      {status === "error" && (
        <div className="mt-6 flex items-start gap-2 rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF4D4D]" />
          <p className="text-[#E1E3E1] text-sm">{errorMessage}</p>
        </div>
      )}

      {searchLoading && (
        <p className="mt-6 text-[#B9CBB9] text-sm">Loading player data…</p>
      )}

      {/* Results table */}
      {status === "results" && blendedData.length > 0 && (
        <div className="mt-6 min-h-0 flex-1">
          <PlayerTable
            data={blendedData}
            inPossession={
              selectedInPossession
                ? { metrics: selectedInPossession.metrics }
                : undefined
            }
            outPossession={
              selectedOutPossession
                ? { metrics: selectedOutPossession.metrics }
                : undefined
            }
          />
        </div>
      )}

      {status === "results" && blendedData.length === 0 && (
        <p className="mt-6 text-[#B9CBB9] text-sm">
          No players found for this selection.
        </p>
      )}
    </div>
  );
}

export const Component = TransfersPage;
