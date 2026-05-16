import { AlertCircle, Crosshair, Loader2 } from "lucide-react";
import type { RecruitmentGap, Tactic } from "@/lib/types";
import { RecruitmentGapCard } from "./recruitment-gap-card";

export function RecruitmentPanel({
  recruitmentData,
  recruitmentLoading,
  recruitmentError,
  selectedTactic,
  hasSavedLineup,
  onNavigateToScouting,
  onViewAll,
}: {
  recruitmentData: RecruitmentGap[];
  recruitmentLoading: boolean;
  recruitmentError: string;
  selectedTactic: Tactic | null;
  hasSavedLineup: boolean;
  onNavigateToScouting?: (position: string) => void;
  onViewAll: () => void;
}) {
  const canViewAll = !!selectedTactic && !recruitmentLoading;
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
        <button
          className={`shrink-0 rounded-md border px-3 py-1.5 font-bold text-[11px] uppercase tracking-widest transition-colors ${
            canViewAll
              ? "cursor-pointer border-[#242928] text-[#849585] hover:text-[#00FF88]"
              : "cursor-not-allowed border-[#242928] text-[#849585] opacity-40"
          }`}
          disabled={!canViewAll}
          onClick={onViewAll}
          type="button"
        >
          View All
        </button>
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
          !hasSavedLineup && (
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
          hasSavedLineup && (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
              <Crosshair className="h-8 w-8 text-[#00FF88]" />
              <p className="text-[#B9CBB9] text-sm">
                No upgrade targets found. Your squad is optimal.
              </p>
            </div>
          )}

        {!(recruitmentLoading || recruitmentError) &&
          recruitmentData.map((gap) => (
            <RecruitmentGapCard
              gap={gap}
              key={gap.position}
              onNavigateToScouting={onNavigateToScouting}
            />
          ))}
      </div>
    </div>
  );
}
