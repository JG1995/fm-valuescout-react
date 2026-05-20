import { X } from "lucide-react";
import { useCallback, useEffect } from "react";
import type { RecruitmentGap } from "@/lib/types";
import { formatPosition } from "@/util";
import { RecruitmentGapCard } from "./recruitment-gap-card";

interface RecruitmentOverviewModalProps {
  allPositions: string[];
  gaps: RecruitmentGap[];
  onClose: () => void;
  onNavigateToScouting?: (position: string) => void;
  open: boolean;
  tacticName: string;
}

export function RecruitmentOverviewModal({
  allPositions,
  gaps,
  onClose,
  onNavigateToScouting,
  open,
  tacticName,
}: RecruitmentOverviewModalProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.target === e.currentTarget) {
        onClose();
      }
    },
    [onClose]
  );

  if (!open) {
    return null;
  }

  const gapPositions = new Set(gaps.map((g) => g.position));
  const noUpgradePositions = allPositions.filter((p) => !gapPositions.has(p));

  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: backdrop layer
    // biome-ignore lint/a11y/useKeyWithClickEvents: backdrop handles Escape via keydown listener
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={handleBackdropClick}
      role="dialog"
    >
      <div className="relative flex max-h-[85vh] w-full max-w-3xl flex-col rounded-lg border border-[#242928] bg-[#0B0E0D] shadow-2xl">
        <div className="flex items-center justify-between border-[#242928] border-b px-6 py-4">
          <div>
            <span className="font-bold text-[#00FF88] text-[10px] uppercase tracking-widest">
              {tacticName}
            </span>
            <h2 className="mt-1 font-semibold text-[#E1E3E1] text-[18px] leading-tight tracking-tight">
              Positional Upgrades
            </h2>
          </div>
          <button
            className="rounded-md p-1 text-[#849585] transition-colors hover:text-[#E1E3E1]"
            onClick={onClose}
            type="button"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="flex flex-col gap-4">
            {gaps.map((gap) => (
              <RecruitmentGapCard
                gap={gap}
                key={gap.position}
                onNavigateToScouting={onNavigateToScouting}
              />
            ))}

            {noUpgradePositions.length > 0 && (
              <div className="rounded-lg border border-[#00FF88]/20 bg-[#00FF88]/5 p-4">
                <p className="mb-3 text-center font-bold text-[#00FF88] text-[11px] uppercase tracking-widest">
                  No upgrades available — your squad is already optimal!
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {noUpgradePositions.map((pos) => (
                    <span
                      className="rounded border border-[#242928] bg-[#191c1b] px-3 py-1.5 font-bold text-[#849585] text-[11px] uppercase tracking-widest"
                      key={pos}
                    >
                      {formatPosition(pos)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {gaps.length === 0 && noUpgradePositions.length === 0 && (
              <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
                <p className="text-[#849585] text-sm">
                  No position data available.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
