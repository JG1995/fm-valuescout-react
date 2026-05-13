import { AlertCircle, Loader2, Upload, X } from "lucide-react";
import { useEffect } from "react";
import { useImport } from "@/features/import-csv/hooks/use-import";
import type { ImportType } from "@/features/import-csv/types";

const PATH_SEPARATOR = /[/\\]/;

interface ImportModalProps {
  onClose: () => void;
  open: boolean;
}

export function ImportModal({ open, onClose }: ImportModalProps) {
  const {
    filePath,
    sourceType,
    status,
    progress,
    errorMessage,
    handlePickFile,
    handleImport,
    setSourceType,
    isBusy,
    reset,
  } = useImport({ onClose });

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      reset();
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open, reset]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isBusy) {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose, isBusy]);

  if (!open) {
    return null;
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: backdrop layer
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: backdrop layer
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) {
          onClose();
        }
      }}
      onKeyDown={(e) => {
        if (
          !isBusy &&
          (e.key === "Escape" || e.key === " " || e.key === "Enter")
        ) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-lg rounded-lg border border-[#242928] bg-[#0B0E0D] p-8 shadow-2xl">
        <button
          className={`absolute top-4 right-4 rounded-md p-1 text-[#849585] transition-colors hover:text-[#E1E3E1] ${
            isBusy ? "pointer-events-none opacity-30" : ""
          }`}
          disabled={isBusy}
          onClick={onClose}
          type="button"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="space-y-2">
          <h2 className="font-semibold text-[#E1E3E1] text-[24px] leading-tight tracking-tight">
            Import Data
          </h2>
          <p className="text-[#B9CBB9] text-sm">
            Upload your Football Manager CSV export to begin scouting.
          </p>
        </div>

        <div className="mt-6 space-y-4">
          <div className="flex rounded-md border border-[#242928] p-1">
            {(["scouting", "squad"] as ImportType[]).map((type) => (
              <button
                className={`flex-1 rounded-sm px-4 py-2 font-medium text-sm transition-colors ${
                  sourceType === type
                    ? "bg-[#00FF88] text-black"
                    : "text-[#B9CBB9] hover:text-[#E1E3E1]"
                }`}
                disabled={isBusy}
                key={type}
                onClick={() => setSourceType(type)}
                type="button"
              >
                {type === "scouting" ? "Scouting Pool" : "Squad"}
              </button>
            ))}
          </div>

          <button
            className="flex w-full cursor-pointer flex-col items-center gap-4 rounded-lg border-2 border-[#3b4d3b] border-dashed bg-[#191c1b] p-12 transition-colors hover:border-[#00FF88]/50"
            disabled={isBusy}
            onClick={handlePickFile}
            type="button"
          >
            <Upload className="h-8 w-8 text-[#B9CBB9]" />
            <div className="text-center">
              {filePath ? (
                <>
                  <p className="font-medium text-[#E1E3E1] text-sm">
                    {filePath.split(PATH_SEPARATOR).pop()}
                  </p>
                  <p className="mt-1 text-[#00FF88] text-sm">
                    Click to change file
                  </p>
                </>
              ) : (
                <>
                  <p className="font-medium text-[#E1E3E1] text-sm">
                    Drop your CSV file here
                  </p>
                  <p className="mt-1 text-[#00FF88] text-sm">
                    or click to browse
                  </p>
                </>
              )}
            </div>
          </button>

          {status !== "idle" && status !== "picking" && (
            <div className="space-y-4">
              {status === "importing" && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-[#00FF88]" />
                    <span className="text-[#B9CBB9] text-sm">
                      Importing{sourceType === "squad" ? " squad" : ""}…
                    </span>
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
            </div>
          )}

          <button
            className="w-full rounded-md bg-[#00FF88] px-6 py-3 font-semibold text-black text-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            disabled={!filePath || isBusy}
            onClick={handleImport}
            type="button"
          >
            Import {sourceType === "scouting" ? "Scouting" : "Squad"} Data
          </button>
        </div>
      </div>
    </div>
  );
}
