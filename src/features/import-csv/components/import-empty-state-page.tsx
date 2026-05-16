import { Upload } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { useDirectImport } from "@/hooks/use-direct-import";
import type { ImportType } from "@/types/import";
import { ImportProgressUI } from "./import-progress-ui";

interface ImportEmptyStatePageProps {
  buttonLabel: string;
  description: string;
  footer?: ReactNode;
  icon: ReactNode;
  onImported: () => void;
  onUploadClick?: (start: () => void) => void;
  sourceType: ImportType;
  title: string;
}

export function ImportEmptyStatePage({
  buttonLabel,
  description,
  footer,
  icon,
  onImported,
  onUploadClick,
  sourceType,
  title,
}: ImportEmptyStatePageProps) {
  const { status, progress, errorMessage, start, reset } =
    useDirectImport(sourceType);

  const isBusy = status === "picking" || status === "importing";

  useEffect(() => {
    if (status === "success") {
      onImported();
      reset();
    }
  }, [status, onImported, reset]);

  function handleUploadClick() {
    if (onUploadClick) {
      onUploadClick(start);
      return;
    }
    start();
  }

  return (
    <div className="flex h-full flex-col items-center justify-center p-6">
      <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-[#242928] bg-[#191c1b] p-12">
        {icon}
        <div className="text-center">
          <p className="font-semibold text-[#E1E3E1] text-lg">{title}</p>
          <p className="mt-1 text-[#B9CBB9] text-sm">{description}</p>

          {status !== "importing" && (
            <button
              className="mt-4 rounded-md bg-[#00FF88] px-4 py-2 font-semibold text-black text-sm transition-opacity hover:opacity-90"
              disabled={isBusy}
              onClick={handleUploadClick}
              type="button"
            >
              <span className="flex items-center gap-2">
                <Upload className="h-4 w-4" />
                {buttonLabel}
              </span>
            </button>
          )}

          <ImportProgressUI
            errorMessage={errorMessage}
            progress={progress}
            status={status}
          />

          {footer}
        </div>
      </div>
    </div>
  );
}
