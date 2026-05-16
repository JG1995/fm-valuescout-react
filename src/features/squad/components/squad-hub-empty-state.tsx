import { Users } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { ImportEmptyStatePage } from "@/features/import-csv/components/import-empty-state-page";
import { ScoutingRequiredModal } from "@/features/import-csv/components/scouting-required-modal";
import type { DataStatus } from "@/lib/types";

export function SquadHubEmptyState({
  dataStatus,
  onImported,
}: {
  dataStatus: DataStatus;
  onImported: () => void;
}) {
  const navigate = useNavigate();
  const [scoutingModalOpen, setScoutingModalOpen] = useState(false);

  return (
    <>
      <ImportEmptyStatePage
        buttonLabel="Upload Squad CSV"
        description="Import your squad CSV to analyze your team against the scouting pool."
        footer={
          dataStatus.has_scouting ? (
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
          ) : undefined
        }
        icon={<Users className="h-12 w-12 text-[#B9CBB9]" />}
        onImported={onImported}
        onUploadClick={(start) => {
          if (!dataStatus.has_scouting) {
            setScoutingModalOpen(true);
            return;
          }
          start();
        }}
        sourceType="squad"
        title="No squad data found"
      />

      <ScoutingRequiredModal
        onClose={() => setScoutingModalOpen(false)}
        onImported={onImported}
        open={scoutingModalOpen}
      />
    </>
  );
}
