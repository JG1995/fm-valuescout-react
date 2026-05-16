import type { TacticalFitResult } from "@/lib/types";

interface TacticalFitGaugeProps {
  fit: TacticalFitResult | null;
  loading: boolean;
  reason: string | null;
}

function formatPos(pos: string): string {
  return pos.replace("_", " ");
}

function ringColor(score: number | null): string {
  if (score == null) {
    return "#323534";
  }
  if (score >= 75) {
    return "#00FF88";
  }
  if (score >= 50) {
    return "#8E9593";
  }
  return "#FF4D4D";
}

function scoreTextClass(score: number | null): string {
  if (score == null) {
    return "text-[#849585]";
  }
  if (score >= 75) {
    return "text-[#00FF88]";
  }
  if (score >= 50) {
    return "text-[#8E9593]";
  }
  return "text-[#FF4D4D]";
}

function positionDisplay(fit: TacticalFitResult | null): string | null {
  if (!fit) {
    return null;
  }
  if (fit.position !== fit.op_position) {
    return `${formatPos(fit.position)}/${formatPos(fit.op_position)}`;
  }
  return formatPos(fit.position);
}

export function TacticalFitGauge({
  fit,
  loading,
  reason,
}: TacticalFitGaugeProps) {
  const score = fit ? Math.round(fit.quality_score) : null;
  const r = 28;
  const C = 2 * Math.PI * r;
  const offset = score == null ? C : C * (1 - score / 100);
  const posDisplay = positionDisplay(fit);
  const archetypeDisplay =
    fit?.ip_archetype_name ?? fit?.op_archetype_name ?? null;

  return (
    <div className="flex flex-col items-center justify-center gap-1.5">
      <div className="relative flex h-16 w-16 items-center justify-center">
        <svg
          aria-label={
            score == null
              ? "No tactical fit score"
              : `Tactical fit score: ${score}%`
          }
          className="h-full w-full -rotate-90"
          role="img"
          viewBox="0 0 64 64"
        >
          <circle
            cx="32"
            cy="32"
            fill="none"
            r={r}
            stroke="#323534"
            strokeWidth="4"
          />
          {score != null && (
            <circle
              cx="32"
              cy="32"
              fill="none"
              r={r}
              stroke={ringColor(score)}
              strokeDasharray={C}
              strokeDashoffset={offset}
              strokeLinecap="round"
              strokeWidth="4"
            />
          )}
        </svg>
        <span className={`absolute font-bold text-lg ${scoreTextClass(score)}`}>
          {loading ? "..." : (score ?? "\u2014")}
        </span>
      </div>
      <span className="font-bold text-[#00FF88]/70 text-[9px] uppercase tracking-wider">
        Tactical Fit
      </span>
      {posDisplay && (
        <span className="font-bold text-[#E1E3E1] text-xs tracking-wide">
          {posDisplay}
        </span>
      )}
      {!(loading || fit) && reason === "no-tactic" && (
        <span className="max-w-[80px] text-center text-[#849585] text-[10px] leading-tight">
          Set a tactic in Squad
        </span>
      )}
      {!(loading || fit) && reason === "no-fit" && (
        <span className="max-w-[80px] text-center text-[#849585] text-[10px] leading-tight">
          No fit in active tactic
        </span>
      )}
      {archetypeDisplay && (
        <span
          className="mt-0.5 max-w-[110px] truncate text-center text-[#849585] text-[10px]"
          title={archetypeDisplay}
        >
          {archetypeDisplay}
        </span>
      )}
    </div>
  );
}
