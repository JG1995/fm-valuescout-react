import { AlertCircle, Loader2, Upload, X } from "lucide-react";
import { useDirectImport } from "@/features/import-csv/hooks/use-direct-import";

interface ScoutingRequiredModalProps {
  onClose: () => void;
  onImported: () => void;
  open: boolean;
}

export function ScoutingRequiredModal({
  onClose,
  onImported,
  open,
}: ScoutingRequiredModalProps) {
  const { status, progress, errorMessage, start, reset } =
    useDirectImport("scouting");

  if (!open) {
    return null;
  }

  const isBusy = status === "picking" || status === "importing";

  function handleClose() {
    if (isBusy) {
      return;
    }
    reset();
    onClose();
  }

  function handleImportClick() {
    start();
  }

  if (status === "success") {
    onImported();
    reset();
    onClose();
    return null;
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: backdrop layer
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: backdrop layer
    // biome-ignore lint/a11y/useKeyWithClickEvents: backdrop layer
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) {
          handleClose();
        }
      }}
    >
      <div className="relative w-full max-w-lg rounded-lg border border-[#242928] bg-[#0B0E0D] p-8 shadow-2xl">
        <button
          className={`absolute top-4 right-4 rounded-md p-1 text-[#849585] transition-colors hover:text-[#E1E3E1] ${
            isBusy ? "pointer-events-none opacity-30" : ""
          }`}
          disabled={isBusy}
          onClick={handleClose}
          type="button"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="space-y-2">
          <h2 className="font-semibold text-[#E1E3E1] text-[24px] leading-tight tracking-tight">
            Scouting Data Required
          </h2>
          <p className="text-[#B9CBB9] text-sm">
            Squad analysis requires a scouting pool for percentile comparison.
            Upload your scouting CSV first.
          </p>
        </div>

        <div className="mt-6 space-y-4">
          <button
            className="flex w-full cursor-pointer flex-col items-center gap-4 rounded-lg border-2 border-[#3b4d3b] border-dashed bg-[#191c1b] p-12 transition-colors hover:border-[#00FF88]/50"
            disabled={isBusy}
            onClick={handleImportClick}
            type="button"
          >
            <Upload className="h-8 w-8 text-[#B9CBB9]" />
            <div className="text-center">
              <p className="font-medium text-[#E1E3E1] text-sm">
                Upload Scouting CSV
              </p>
              <p className="mt-1 text-[#00FF88] text-sm">
                Click to browse files
              </p>
            </div>
          </button>

          {status === "importing" && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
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
            <div className="flex items-start gap-2 rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF4D4D]" />
              <p className="text-[#E1E3E1] text-sm">{errorMessage}</p>
            </div>
          )}

          <button
            className="w-full rounded-md border border-[#242928] px-6 py-3 font-bold text-[#849585] text-sm uppercase tracking-widest transition-colors hover:text-[#E1E3E1]"
            disabled={isBusy}
            onClick={handleClose}
            type="button"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
