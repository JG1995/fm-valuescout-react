import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  Crosshair,
  Goal,
  Loader2,
  Upload,
  User,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ScoutingRequiredModal } from "@/features/import-csv/components/scouting-required-modal";
import { useDirectImport } from "@/features/import-csv/hooks/use-direct-import";
import { useArchetypes } from "@/features/scouting-view/hooks/use-archetypes";
import { blendScores } from "@/features/scouting-view/utils/blending";
import { FormationThumbnail } from "@/features/squad/components/formation-thumbnail";
import { TacticPickerDialog } from "@/features/squad/components/tactic-picker-dialog";
import { deserializePlayerData } from "@/lib/arrow";
import {
  getDataStatus,
  getDualRoleScores,
  getSquadConfig,
  getTactics,
  loadStartingXi,
} from "@/lib/tauri";
import type {
  DataStatus,
  PlayerRow,
  SavedLineup,
  SquadConfig,
  Tactic,
} from "@/lib/types";
import { useScoutingStore } from "@/stores/scouting-store";

interface RecruitmentGap {
  gap: number;
  position: string;
  priority: string;
  priorityClass: string;
  squadQuality: number;
  topOption: PlayerRow;
  valueOption: PlayerRow | null;
}

const GAP_TIERS = [
  {
    min: 20,
    label: "Critical Need",
    className: "bg-[#93000a]/20 text-[#ffb4ab]",
  },
  {
    min: 10,
    label: "High Priority",
    className: "bg-[#454a49]/40 text-[#FFD700]",
  },
  {
    min: 0.1,
    label: "Recommended",
    className: "bg-[#454a49]/40 text-[#c3c7c6]",
  },
] as const;

function classifyGap(gap: number): { label: string; className: string } {
  for (const tier of GAP_TIERS) {
    if (gap >= tier.min) {
      return tier;
    }
  }
  return GAP_TIERS[2];
}

interface PositionArch {
  ipArch: string | null;
  ipPhase: string | null;
  ipPosition: string;
  oopPosition: string;
  opArch: string | null;
  opPhase: string | null;
}

function buildPositionArchMap(tactic: Tactic): Map<string, PositionArch> {
  const map = new Map<string, PositionArch>();
  for (const node of tactic.nodes) {
    const pos = node.in_possession.resolved_position;
    if (map.has(pos)) {
      continue;
    }
    const ip = node.in_possession.assigned_archetype;
    const op = node.out_of_possession.assigned_archetype;
    if (!(ip || op)) {
      continue;
    }
    map.set(pos, {
      ipArch: ip?.name ?? null,
      ipPhase: ip?.phase ?? null,
      ipPosition: node.in_possession.resolved_position,
      oopPosition: node.out_of_possession.resolved_position,
      opArch: op?.name ?? null,
      opPhase: op?.phase ?? null,
    });
  }
  return map;
}

function findValueOption(
  blended: PlayerRow[],
  topOption: PlayerRow,
  squadQuality: number
): PlayerRow | null {
  const topValue = Number(topOption.transfer_value ?? 0);
  const candidates = blended.filter(
    (r) =>
      r.quality_score > squadQuality &&
      !(topValue !== 0 && r.uid === topOption.uid) &&
      !(topValue !== 0 && Number(r.transfer_value ?? 0) >= topValue)
  );
  return candidates.length > 0
    ? candidates.sort((a, b) => b.value_score - a.value_score)[0]
    : null;
}

async function computeRecruitmentGaps(
  positionSet: Map<string, PositionArch>,
  lineup: SavedLineup | null
): Promise<RecruitmentGap[]> {
  const gaps: RecruitmentGap[] = [];

  for (const [pos, arch] of positionSet) {
    try {
      const positions = [arch.ipPosition];
      if (arch.oopPosition && arch.oopPosition !== arch.ipPosition) {
        positions.push(arch.oopPosition);
      }

      const buffer = await getDualRoleScores({
        positions,
        comparisonPool: "position",
        requireAllPositions: positions.length > 1,
        ipArchetype: arch.ipArch ?? undefined,
        ipPhase: arch.ipPhase ?? undefined,
        opArchetype: arch.opArch ?? undefined,
        opPhase: arch.opPhase ?? undefined,
      });

      const rows = deserializePlayerData(buffer);
      const marketOnly = rows.filter((r) => r.source === 0);

      const hasOpArch = !!(arch.opArch && arch.opPhase);
      const weight = hasOpArch ? 50 : 100;
      const blended = blendScores(marketOnly, weight);

      blended.sort((a, b) => b.quality_score - a.quality_score);
      if (blended.length === 0) {
        continue;
      }

      const topOption = blended[0];

      const squadNode = lineup?.nodes.find(
        (n) => n.position === pos && n.first
      );
      const squadQuality = squadNode?.first?.quality_score ?? 0;

      const gap = topOption.quality_score - squadQuality;
      if (gap <= 0) {
        continue;
      }

      const valueOption = findValueOption(blended, topOption, squadQuality);

      gaps.push({
        position: pos,
        priority: classifyGap(gap).label,
        priorityClass: classifyGap(gap).className,
        gap,
        topOption,
        valueOption,
        squadQuality,
      });
    } catch {
      /* skip positions that fail to fetch */
    }
  }

  return gaps;
}

function SquadHubEmptyState({
  dataStatus,
  onImported,
}: {
  dataStatus: DataStatus;
  onImported: () => void;
}) {
  const navigate = useNavigate();
  const { status, progress, errorMessage, start, reset } =
    useDirectImport("squad");
  const [scoutingModalOpen, setScoutingModalOpen] = useState(false);

  useEffect(() => {
    if (status === "success") {
      onImported();
      reset();
    }
  }, [status, onImported, reset]);

  function handleUploadClick() {
    if (!dataStatus.has_scouting) {
      setScoutingModalOpen(true);
      return;
    }
    start();
  }

  const isBusy = status === "picking" || status === "importing";

  return (
    <div className="flex h-full flex-col items-center justify-center p-6">
      <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-[#242928] bg-[#191c1b] p-12">
        <Users className="h-12 w-12 text-[#B9CBB9]" />
        <div className="text-center">
          <p className="font-semibold text-[#E1E3E1] text-lg">
            No squad data found
          </p>
          <p className="mt-1 text-[#B9CBB9] text-sm">
            Import your squad CSV to analyze your team against the scouting
            pool.
          </p>

          {status !== "importing" && (
            <button
              className="mt-4 rounded-md bg-[#00FF88] px-4 py-2 font-semibold text-black text-sm transition-opacity hover:opacity-90"
              disabled={isBusy}
              onClick={handleUploadClick}
              type="button"
            >
              <span className="flex items-center gap-2">
                <Upload className="h-4 w-4" />
                Upload Squad CSV
              </span>
            </button>
          )}

          {status === "importing" && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-[#00FF88]" />
                <span className="text-[#B9CBB9] text-sm">Importing…</span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-[#242928]">
                <div
                  className="h-full rounded-full bg-[#00FF88] transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {status === "error" && (
            <div className="mt-4 flex items-start gap-2 rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4 text-left">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF4D4D]" />
              <p className="text-[#E1E3E1] text-sm">{errorMessage}</p>
            </div>
          )}

          {dataStatus.has_scouting && (
            <p className="mt-3 text-[#849585] text-xs">
              Or use the{" "}
              <button
                className="text-[#00FF88] hover:underline"
                onClick={() => navigate("/transfers")}
                type="button"
              >
                import modal
              </button>{" "}
              for more options.
            </p>
          )}
        </div>
      </div>

      <ScoutingRequiredModal
        onClose={() => setScoutingModalOpen(false)}
        onImported={onImported}
        open={scoutingModalOpen}
      />
    </div>
  );
}

function RecruitmentPanel({
  recruitmentData,
  recruitmentLoading,
  recruitmentError,
  selectedTactic,
  savedLineup,
  onNavigateToScouting,
}: {
  recruitmentData: RecruitmentGap[];
  recruitmentLoading: boolean;
  recruitmentError: string;
  selectedTactic: Tactic | null;
  savedLineup: SavedLineup | null;
  onNavigateToScouting?: (position: string) => void;
}) {
  const navigate = useNavigate();
  return (
    <div className="flex h-full flex-col rounded-lg border border-[#242928] bg-[#191c1b] p-6">
      <div className="mb-6 flex items-start justify-between border-[#242928] border-b pb-4">
        <div>
          <h2 className="font-semibold text-[#E1E3E1] text-[18px] leading-tight tracking-tight">
            Recruitment &amp; Upgrades
          </h2>
          <p className="mt-1 font-bold text-[#849585] text-[11px] uppercase tracking-widest">
            Top Positional Needs
          </p>
        </div>
        <Crosshair className="h-5 w-5 shrink-0 text-[#00FF88]" />
      </div>

      <div className="flex flex-1 flex-col gap-4">
        {recruitmentLoading && (
          <div className="flex flex-1 items-center justify-center gap-2 py-8">
            <Loader2 className="h-5 w-5 animate-spin text-[#00FF88]" />
            <span className="text-[#B9CBB9] text-sm">
              Analyzing transfer market…
            </span>
          </div>
        )}

        {recruitmentError && (
          <div className="flex flex-1 items-start">
            <div className="rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4">
              <p className="text-[#E1E3E1] text-sm">{recruitmentError}</p>
            </div>
          </div>
        )}

        {!(recruitmentLoading || recruitmentError) &&
          recruitmentData.length === 0 &&
          !selectedTactic && (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
              <AlertCircle className="h-8 w-8 text-[#849585]" />
              <p className="text-[#B9CBB9] text-sm">
                Select a tactic to see transfer targets.
              </p>
            </div>
          )}

        {!(recruitmentLoading || recruitmentError) &&
          recruitmentData.length === 0 &&
          selectedTactic &&
          !savedLineup && (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
              <AlertCircle className="h-8 w-8 text-[#849585]" />
              <p className="text-[#B9CBB9] text-sm">
                Save a Starting XI first to see upgrade targets.
              </p>
            </div>
          )}

        {!(recruitmentLoading || recruitmentError) &&
          recruitmentData.length === 0 &&
          selectedTactic &&
          savedLineup && (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
              <Crosshair className="h-8 w-8 text-[#00FF88]" />
              <p className="text-[#B9CBB9] text-sm">
                No upgrade targets found. Your squad is optimal.
              </p>
            </div>
          )}

        {!(recruitmentLoading || recruitmentError) &&
          recruitmentData.map((gap) => (
            <div
              className="group rounded border border-[#242928] bg-[#0B0E0D] p-4 transition-colors hover:bg-[#1d201f]"
              key={gap.position}
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded px-2 py-0.5 font-bold text-[11px] uppercase tracking-widest ${gap.priorityClass}`}
                  >
                    {gap.position}
                  </span>
                  <span className="font-medium text-[#E1E3E1] text-[13px]">
                    {gap.priority}
                  </span>
                  <span className="text-[#849585] text-[11px]">
                    +{gap.gap.toFixed(1)}
                  </span>
                </div>
                <button
                  className="cursor-pointer"
                  onClick={() => onNavigateToScouting?.(gap.position)}
                  type="button"
                >
                  <ArrowRight className="h-4 w-4 text-[#849585] transition-colors group-hover:text-[#00FF88]" />
                </button>
              </div>

              <button
                className="flex w-full cursor-pointer items-center gap-4 rounded border border-[#242928] bg-[#191c1b] p-3 text-left transition-colors hover:bg-[#242928]"
                onClick={() => navigate(`/player/${gap.topOption.uid}`)}
                type="button"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-[#242928] bg-[#0B0E0D]">
                  <User className="h-5 w-5 text-[#849585]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-[#00FF88] text-[15px]">
                    {gap.topOption.name}
                  </div>
                  <div className="mt-0.5 font-bold text-[#849585] text-[10px] uppercase tracking-widest">
                    {gap.topOption.club} &bull; {gap.topOption.age}y
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="rounded border border-[#00FF88]/30 bg-[#00FF88]/10 px-2 py-0.5">
                    <span className="font-bold text-[#E1E3E1] text-[12px]">
                      {gap.topOption.quality_score.toFixed(1)}
                    </span>
                    <span className="ml-1 font-bold text-[#849585] text-[10px] uppercase tracking-widest">
                      Qual
                    </span>
                  </div>
                </div>
              </button>

              {gap.valueOption && (
                <button
                  className="mt-2 flex w-full cursor-pointer items-center gap-4 rounded border border-[#242928] bg-[#1d201f] p-2.5 text-left opacity-80 transition-colors hover:bg-[#242928]"
                  onClick={() => navigate(`/player/${gap.valueOption?.uid}`)}
                  type="button"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#242928] bg-[#0B0E0D]">
                    <User className="h-4 w-4 text-[#849585]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-[#B9CBB9] text-[13px]">
                      {gap.valueOption.name}
                    </div>
                    <div className="font-bold text-[#849585] text-[9px] uppercase tracking-widest">
                      {gap.valueOption.club} &bull; {gap.valueOption.age}y
                      &middot; Value Option
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-right">
                    <span className="font-medium text-[#E1E3E1] text-[11px] tabular-nums">
                      {gap.valueOption.quality_score.toFixed(1)} Q
                    </span>
                    <span className="font-medium text-[#849585] text-[11px] tabular-nums">
                      {gap.valueOption.value_score.toFixed(1)} V
                    </span>
                  </div>
                </button>
              )}

              {!gap.valueOption && (
                <div className="mt-2 rounded bg-[#1d201f] px-3 py-2 text-center">
                  <span className="text-[#849585] text-[11px]">
                    No value upgrade available
                  </span>
                </div>
              )}
            </div>
          ))}
      </div>
    </div>
  );
}

export function SquadHubPage() {
  const navigate = useNavigate();
  const [config, setConfig] = useState<SquadConfig | null>(null);
  const [tactics, setTactics] = useState<Tactic[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dataStatus, setDataStatus] = useState<DataStatus | null>(null);
  const [dataStatusLoading, setDataStatusLoading] = useState(true);

  const { ipOptions, opOptions } = useArchetypes();
  const setSelectedIP = useScoutingStore((s) => s.setSelectedIP);
  const setSelectedOP = useScoutingStore((s) => s.setSelectedOP);
  const setIpPositions = useScoutingStore((s) => s.setIpPositions);
  const setOopPositions = useScoutingStore((s) => s.setOopPositions);

  const loadDataStatus = useCallback(async () => {
    setDataStatusLoading(true);
    const s = await getDataStatus();
    setDataStatus(s);
    setDataStatusLoading(false);
  }, []);

  const loadConfig = useCallback(async () => {
    const c = await getSquadConfig();
    setConfig(c);
  }, []);

  const loadTactics = useCallback(async () => {
    const t = await getTactics();
    setTactics(t);
  }, []);

  useEffect(() => {
    loadDataStatus();
    loadConfig();
    loadTactics();
  }, [loadDataStatus, loadConfig, loadTactics]);

  const selectedTactic = useMemo(
    () =>
      config?.selected_tactic_id == null
        ? null
        : (tactics.find((t) => t.id === config.selected_tactic_id) ?? null),
    [config?.selected_tactic_id, tactics]
  );

  const [savedLineup, setSavedLineup] = useState<SavedLineup | null>(null);
  const [recruitmentData, setRecruitmentData] = useState<RecruitmentGap[]>([]);
  const [recruitmentLoading, setRecruitmentLoading] = useState(false);
  const [recruitmentError, setRecruitmentError] = useState("");

  const loadRecruitmentData = useCallback(async () => {
    if (!selectedTactic) {
      return;
    }

    setRecruitmentLoading(true);
    setRecruitmentError("");

    try {
      let lineup: SavedLineup | null = null;
      try {
        lineup = await loadStartingXi(selectedTactic.id);
      } catch {
        /* saved lineup may not exist */
      }
      if (lineup) {
        setSavedLineup(lineup);
      }

      const positionSet = buildPositionArchMap(selectedTactic);

      if (positionSet.size === 0) {
        setRecruitmentData([]);
        setRecruitmentLoading(false);
        return;
      }

      const gaps = await computeRecruitmentGaps(positionSet, lineup);
      gaps.sort((a, b) => b.gap - a.gap);
      setRecruitmentData(gaps.slice(0, 3));
    } catch (e) {
      setRecruitmentError(String(e));
    } finally {
      setRecruitmentLoading(false);
    }
  }, [selectedTactic]);

  useEffect(() => {
    if (selectedTactic) {
      loadRecruitmentData();
    } else {
      setRecruitmentData([]);
      setSavedLineup(null);
    }
  }, [selectedTactic, loadRecruitmentData]);

  const handleTacticSelect = useCallback(() => {
    loadConfig();
    loadTactics();
  }, [loadConfig, loadTactics]);

  const handleNavigateToScouting = useCallback(
    (position: string) => {
      if (!selectedTactic) {
        return;
      }
      const posArchMap = buildPositionArchMap(selectedTactic);
      const arch = posArchMap.get(position);
      if (!arch) {
        navigate("/transfers");
        return;
      }
      const allOptions = [...ipOptions, ...opOptions];
      const ip =
        arch.ipArch && arch.ipPhase
          ? (allOptions.find(
              (o) => o.name === arch.ipArch && o.phase === arch.ipPhase
            ) ?? null)
          : null;
      const op =
        arch.opArch && arch.opPhase
          ? (allOptions.find(
              (o) => o.name === arch.opArch && o.phase === arch.opPhase
            ) ?? null)
          : null;
      setSelectedIP(ip);
      setSelectedOP(op);
      setIpPositions([arch.ipPosition]);
      setOopPositions([arch.oopPosition]);
      navigate("/transfers");
    },
    [
      selectedTactic,
      ipOptions,
      opOptions,
      setSelectedIP,
      setSelectedOP,
      setIpPositions,
      setOopPositions,
      navigate,
    ]
  );

  if (dataStatusLoading) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <Loader2 className="h-6 w-6 animate-spin text-[#00FF88]" />
      </div>
    );
  }

  if (dataStatus && !dataStatus.has_squad) {
    return (
      <SquadHubEmptyState dataStatus={dataStatus} onImported={loadDataStatus} />
    );
  }

  return (
    <div className="p-6">
      <h1 className="font-semibold text-[#E1E3E1] text-[24px] leading-tight tracking-tight">
        Squad Hub
      </h1>
      <p className="mt-1 text-[#B9CBB9] text-sm">
        First Team Overview &amp; Strategic Recruitment
      </p>

      <div className="mt-8 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="flex flex-col gap-4 xl:col-span-1">
          <div className="flex flex-col rounded-lg border border-[#242928] bg-[#191c1b] p-6">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-semibold text-[#E1E3E1] text-[18px] leading-tight tracking-tight">
                Squad Overview
              </h2>
              <Users className="h-5 w-5 text-[#00FF88]" />
            </div>
            <div className="grid flex-1 grid-cols-2 gap-3">
              <div className="flex flex-col items-center justify-center rounded bg-[#0B0E0D] p-4">
                <span className="mb-2 font-bold text-[#849585] text-[11px] uppercase tracking-widest">
                  Total Players
                </span>
                <span className="font-semibold text-[#E1E3E1] text-[28px] leading-tight tracking-tight">
                  {dataStatus?.squad_count ?? "—"}
                </span>
              </div>
              <div className="flex flex-col items-center justify-center rounded bg-[#0B0E0D] p-4">
                <span className="mb-2 font-bold text-[#849585] text-[11px] uppercase tracking-widest">
                  Avg Age
                </span>
                <span className="font-semibold text-[#E1E3E1] text-[28px] leading-tight tracking-tight">
                  {dataStatus?.squad_avg_age?.toFixed(1) ?? "—"}
                </span>
              </div>
            </div>
            <button
              className="mt-6 w-full cursor-pointer rounded-md bg-[#00FF88] px-5 py-2.5 font-bold text-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90"
              onClick={() => navigate("/squad/table")}
              type="button"
            >
              View Full Roster
            </button>
          </div>

          <div className="rounded-lg border border-[#242928] bg-[#191c1b] p-6">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-semibold text-[#E1E3E1] text-[18px] leading-tight tracking-tight">
                Current Tactics
              </h2>
              <Goal className="h-5 w-5 text-[#00FF88]" />
            </div>

            <button
              className="mb-6 w-full cursor-pointer rounded border border-[#242928] bg-[#0B0E0D] p-3 text-left transition-colors hover:bg-[#1d201f]"
              onClick={() => setDialogOpen(true)}
              type="button"
            >
              <span className="mb-2 block font-bold text-[#849585] text-[11px] uppercase tracking-widest">
                Primary Formation
              </span>
              <div className="flex items-center gap-4">
                <div className="h-[120px] w-[80px] shrink-0">
                  <FormationThumbnail nodes={selectedTactic?.nodes ?? []} />
                </div>
                {selectedTactic ? (
                  <span className="font-semibold text-[#00FF88] text-[20px] leading-tight tracking-[-0.02em]">
                    {selectedTactic.name || "Untitled"}
                  </span>
                ) : (
                  <span className="font-semibold text-[#849585] text-[20px] leading-tight tracking-[-0.02em]">
                    &mdash;
                  </span>
                )}
              </div>
            </button>

            <div className="mb-6">
              <span className="mb-2 block font-bold text-[#849585] text-[11px] uppercase tracking-widest">
                Preferred Starting XI
              </span>
              <div className="flex items-center justify-between rounded border border-[#242928] bg-[#0B0E0D] p-3">
                <span className="text-[#E1E3E1] text-sm">
                  {selectedTactic
                    ? selectedTactic.name || "Untitled"
                    : "No tactic selected"}
                </span>
                <ChevronDown className="h-4 w-4 text-[#849585]" />
              </div>
            </div>

            <button
              className={`mb-4 flex w-full items-center justify-center gap-2 rounded-md border px-4 py-2.5 font-bold text-xs uppercase tracking-widest transition-colors ${
                selectedTactic
                  ? "cursor-pointer border-[#00FF88]/30 bg-[#00FF88]/10 text-[#00FF88] hover:bg-[#00FF88]/20"
                  : "cursor-not-allowed border-[#242928] text-[#849585] opacity-50"
              }`}
              disabled={!selectedTactic}
              onClick={() => {
                if (selectedTactic) {
                  navigate("/squad/starting-xi");
                }
              }}
              type="button"
            >
              <User className="h-4 w-4" />
              Set Starting XI
            </button>

            <button
              className="w-full cursor-pointer rounded-md border border-[#242928] px-4 py-2.5 font-bold text-[#849585] text-xs uppercase tracking-widest transition-colors hover:text-[#E1E3E1]"
              onClick={() => setDialogOpen(true)}
              type="button"
            >
              Manage Tactics
            </button>
          </div>
        </div>

        <div className="xl:col-span-2">
          <RecruitmentPanel
            onNavigateToScouting={handleNavigateToScouting}
            recruitmentData={recruitmentData}
            recruitmentError={recruitmentError}
            recruitmentLoading={recruitmentLoading}
            savedLineup={savedLineup}
            selectedTactic={selectedTactic}
          />
        </div>
      </div>

      <TacticPickerDialog
        onClose={() => setDialogOpen(false)}
        onSelect={handleTacticSelect}
        open={dialogOpen}
        selectedTacticId={config?.selected_tactic_id ?? null}
      />
    </div>
  );
}

export const Component = SquadHubPage;
