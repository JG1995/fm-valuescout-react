import { AlertCircle, Loader2, Upload, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { ScoutingRequiredModal } from "@/features/import-csv/components/scouting-required-modal";
import { useDirectImport } from "@/hooks/use-direct-import";
import type { DataStatus } from "@/lib/types";

export function SquadHubEmptyState({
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
