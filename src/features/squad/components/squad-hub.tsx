import { ChevronDown, Goal, Loader2, User, Users } from "lucide-react";
import { useNavigate } from "react-router";
import { FormationThumbnail } from "@/features/squad/components/formation-thumbnail";
import { RecruitmentOverviewModal } from "@/features/squad/components/recruitment-overview-modal";
import { TacticPickerDialog } from "@/features/squad/components/tactic-picker-dialog";
import { useSquadHub } from "@/features/squad/hooks/use-squad-hub";
import { RecruitmentPanel } from "./recruitment-panel";
import { SquadHubEmptyState } from "./squad-hub-empty-state";

export function SquadHub() {
  const navigate = useNavigate();
  const {
    config,
    dataStatus,
    dataStatusLoading,
    dialogOpen,
    setDialogOpen,
    selectedTactic,
    allPositions,
    recruitmentData,
    allRecruitmentGaps,
    recruitmentLoading,
    recruitmentError,
    hasSavedLineup,
    overviewModalOpen,
    setOverviewModalOpen,
    loadDataStatus,
    handleTacticSelect,
    handleNavigateToScouting,
  } = useSquadHub();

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
            hasSavedLineup={hasSavedLineup}
            onNavigateToScouting={handleNavigateToScouting}
            onViewAll={() => setOverviewModalOpen(true)}
            recruitmentData={recruitmentData}
            recruitmentError={recruitmentError}
            recruitmentLoading={recruitmentLoading}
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

      <RecruitmentOverviewModal
        allPositions={allPositions}
        gaps={allRecruitmentGaps}
        onClose={() => setOverviewModalOpen(false)}
        onNavigateToScouting={handleNavigateToScouting}
        open={overviewModalOpen}
        tacticName={selectedTactic?.name ?? ""}
      />
    </div>
  );
}
