import { open } from "@tauri-apps/plugin-dialog";
import { AlertCircle, CheckCircle2, Loader2, Upload } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { importCsv, onImportProgress } from "@/lib/tauri";

const PATH_SEPARATOR = /[/\\]/;

export function ImportCsvPage() {
  const [filePath, setFilePath] = useState<string | null>(null);
  const [status, setStatus] = useState<
    "idle" | "picking" | "importing" | "success" | "error"
  >("idle");
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [playerCount, setPlayerCount] = useState(0);
  const navigate = useNavigate();

  async function handlePickFile() {
    setStatus("picking");
    const selected = await open({
      multiple: false,
      filters: [{ name: "CSV", extensions: ["csv"] }],
    });
    if (selected) {
      setFilePath(selected);
      setStatus("idle");
    } else {
      setStatus("idle");
    }
  }

  async function handleImport() {
    if (!filePath) {
      return;
    }

    setStatus("importing");
    setProgress(0);
    setErrorMessage("");

    const unlisten = await onImportProgress((p) => setProgress(p));

    try {
      const result = await importCsv(filePath);
      unlisten();
      setPlayerCount(result.player_count);
      setStatus("success");
      setTimeout(() => navigate("/transfers"), 1500);
    } catch (err) {
      unlisten();
      setErrorMessage(String(err));
      setStatus("error");
    }
  }

  const isBusy = status === "picking" || status === "importing";

  return (
    <div className="flex h-full items-center justify-center p-8">
      <div className="w-full max-w-lg space-y-8">
        <div className="space-y-2">
          <h1 className="font-semibold text-[#E1E3E1] text-[32px] leading-[1.2] tracking-tight">
            Import Data
          </h1>
          <p className="text-[#B9CBB9] text-base leading-[1.5]">
            Upload your Football Manager CSV export to begin scouting.
          </p>
        </div>

        {/* Drop zone / file picker */}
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

            {status === "success" && (
              <div className="flex items-center gap-2 rounded-md border border-[#00FF88]/30 bg-[#00FF88]/10 p-4">
                <CheckCircle2 className="h-5 w-5 text-[#00FF88]" />
                <p className="text-[#E1E3E1] text-sm">
                  {playerCount} players imported. Redirecting…
                </p>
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
          Import Data
        </button>
      </div>
    </div>
  );
}

export const Component = ImportCsvPage;
