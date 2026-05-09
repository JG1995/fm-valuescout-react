import { ScoreBadge } from "@/features/scouting-view/components/score-badge";
import { nationToFlagClass } from "@/lib/nations";
import type { PlayerRow } from "@/lib/types";

const RANK_COLORS: Record<number, string> = {
  1: "text-[#FFD700]",
  2: "text-[#C0C0C0]",
  3: "text-[#CD7F32]",
};

function PodiumRow({ player, rank }: { player: PlayerRow; rank: number }) {
  const flagClass = nationToFlagClass(player.nation);
  return (
    <div className="flex gap-3 px-3 py-2.5">
      <span
        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-bold text-sm leading-none ${
          RANK_COLORS[rank] ?? "text-[#8E9593]"
        }`}
      >
        {rank}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium text-[#E1E3E1] text-[13px] leading-tight">
          {player.name}
        </div>
        <div className="mt-0.5 flex items-center gap-1 text-[#849585] text-[11px] leading-none">
          <span className="truncate">{player.club}</span>
          <span>·</span>
          <span>{player.positions}</span>
          {flagClass && <span className={flagClass} title={player.nation} />}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <ScoreBadge value={player.quality_score} />
        <ScoreBadge value={player.value_score} />
      </div>
    </div>
  );
}

export default function Podium({
  players,
  archetypeName,
}: {
  players: PlayerRow[];
  archetypeName: string;
}) {
  const top3 = players
    .filter((p) => p.quality_score != null)
    .sort((a, b) => b.quality_score - a.quality_score)
    .slice(0, 3);

  if (top3.length === 0) {
    return null;
  }

  return (
    <div className="overflow-hidden rounded-lg border border-[#242928] bg-[#111413]">
      <div className="border-[#242928] border-b px-4 py-3 font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest">
        Top 3 — {archetypeName}
      </div>
      {top3.map((player, i) => (
        <div
          className={`${i < top3.length - 1 ? "border-[#242928] border-b" : ""}`}
          key={player.uid}
        >
          <PodiumRow player={player} rank={i + 1} />
        </div>
      ))}
    </div>
  );
}
