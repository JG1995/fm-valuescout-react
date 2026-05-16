import { AlertCircle, Loader2 } from "lucide-react";
import type { DirectImportStatus } from "@/hooks/use-direct-import";

interface ImportProgressUIProps {
  errorMessage: string;
  progress: number;
  status: DirectImportStatus;
}

export function ImportProgressUI({
  errorMessage,
  progress,
  status,
}: ImportProgressUIProps) {
  return (
    <>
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
    </>
  );
}
