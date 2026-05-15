import { ArrowRight, User } from "lucide-react";
import { useNavigate } from "react-router";
import type { PlayerPick, PlayerRow } from "@/lib/types";

export interface RecruitmentGap {
  gap: number;
  position: string;
  priority: string;
  priorityClass: string;
  squadPlayer: PlayerPick | null;
  squadQuality: number;
  topOption: PlayerRow;
  valueOption: PlayerRow | null;
}

function SquadPlayerCard({ player }: { player: PlayerPick }) {
  const navigate = useNavigate();
  return (
    <button
      className="flex w-full cursor-pointer items-center gap-3 rounded border border-[#242928] bg-[#191c1b] p-3 text-left transition-colors hover:bg-[#242928]"
      onClick={() => navigate(`/player/${player.uid}`)}
      type="button"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[#242928] bg-[#0B0E0D]">
        <User className="h-4 w-4 text-[#849585]" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-medium text-[#B9CBB9] text-[13px]">
          {player.name}
        </div>
        <div className="mt-0.5 font-bold text-[#849585] text-[10px] uppercase tracking-widest">
          {player.club}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <span className="font-bold text-[#E1E3E1] text-[12px] tabular-nums">
          {player.quality_score.toFixed(1)}
        </span>
        <span className="ml-1 font-bold text-[#849585] text-[10px] uppercase tracking-widest">
          Q
        </span>
      </div>
    </button>
  );
}

function UpgradePlayerCard({ player }: { player: PlayerRow }) {
  const navigate = useNavigate();
  return (
    <button
      className="flex w-full cursor-pointer items-center gap-3 rounded border border-[#00FF88]/30 bg-[#00FF88]/5 p-3 text-left transition-colors hover:bg-[#00FF88]/10"
      onClick={() => navigate(`/player/${player.uid}`)}
      type="button"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[#00FF88]/30 bg-[#0B0E0D]">
        <User className="h-4 w-4 text-[#00FF88]" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-[#00FF88] text-[13px]">
          {player.name}
        </div>
        <div className="mt-0.5 font-bold text-[#849585] text-[10px] uppercase tracking-widest">
          {player.club} &bull; {player.age}y
        </div>
      </div>
      <div className="shrink-0 text-right">
        <span className="font-bold text-[#00FF88] text-[12px] tabular-nums">
          {player.quality_score.toFixed(1)}
        </span>
        <span className="ml-1 font-bold text-[#849585] text-[10px] uppercase tracking-widest">
          Q
        </span>
      </div>
    </button>
  );
}

export function RecruitmentGapCard({
  gap,
  onNavigateToScouting,
}: {
  gap: RecruitmentGap;
  onNavigateToScouting?: (position: string) => void;
}) {
  const navigate = useNavigate();
  return (
    <div className="group rounded border border-[#242928] bg-[#0B0E0D] p-4 transition-colors hover:bg-[#1d201f]">
      <div className="mb-3 flex items-center justify-between">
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

      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {gap.squadPlayer ? (
            <SquadPlayerCard player={gap.squadPlayer} />
          ) : (
            <div className="rounded border border-[#242928] bg-[#191c1b] p-3">
              <span className="font-bold text-[#849585] text-[10px] uppercase tracking-widest">
                No player assigned
              </span>
            </div>
          )}
        </div>

        <div className="shrink-0 pt-3">
          <ArrowRight className="h-4 w-4 text-[#242928]" />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <UpgradePlayerCard player={gap.topOption} />

          {gap.valueOption && (
            <button
              className="flex w-full cursor-pointer items-center gap-3 rounded border border-[#242928] bg-[#1d201f] p-2.5 text-left opacity-80 transition-colors hover:bg-[#242928]"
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
                  {gap.valueOption.club} &bull; {gap.valueOption.age}y &middot;
                  Value Option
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
            <div className="rounded bg-[#1d201f] px-3 py-2 text-center">
              <span className="text-[#849585] text-[11px]">
                No value upgrade available
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
