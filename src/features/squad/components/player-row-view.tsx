import type { NodePicks, PlayerRow } from "@/lib/types";
import { getPlayerPriority, PRIORITY_OPTIONS } from "../utils/lineup-picks";

interface PlayerRowViewProps {
  onPriorityChange: (player: PlayerRow, value: string) => void;
  picks: NodePicks | undefined;
  row: PlayerRow;
}

export function PlayerRowView({
  row,
  picks,
  onPriorityChange,
}: PlayerRowViewProps) {
  const currentPriority = getPlayerPriority(picks, Number(row.uid));
  const initials = row.name
    .split(" ")
    .map((s) => s[0])
    .join("")
    .slice(0, 2);

  return (
    <tr
      className={`border-[#242928] border-b transition-colors hover:bg-[#191c1b] ${
        currentPriority ? "border-l-2 border-l-[#00FF88]/50 bg-[#00FF88]/5" : ""
      }`}
    >
      <td className="px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#242928] bg-[#0B0E0D]">
            <span className="font-medium text-[#849585] text-[11px]">
              {initials}
            </span>
          </div>
          <span className="font-medium text-[#E1E3E1] text-sm">{row.name}</span>
        </div>
      </td>
      <td className="px-4 py-2.5 text-[#B9CBB9] text-sm">{row.age}</td>
      <td className="px-4 py-2.5 text-[#B9CBB9] text-sm">{row.club}</td>
      <td className="px-4 py-2.5 text-right">
        <span className="inline-flex items-center rounded border border-[#00FF88]/30 bg-[#00FF88]/10 px-2 py-0.5 font-bold text-[#E1E3E1] text-[12px] tabular-nums">
          {row.quality_score.toFixed(1)}
        </span>
      </td>
      <td className="px-4 py-2.5 text-center">
        <select
          className="cursor-pointer rounded border border-[#242928] bg-[#0B0E0D] px-2 py-1 text-[#B9CBB9] text-xs outline-none transition-colors focus:border-[#00FF88]/50"
          onChange={(e) => onPriorityChange(row, e.target.value)}
          value={currentPriority ?? ""}
        >
          {PRIORITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </td>
    </tr>
  );
}
