import { open } from "@tauri-apps/plugin-shell";
import { Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { APP_VERSION } from "@/lib/constants";
import { checkForUpdates } from "@/lib/tauri";
import type { UpdateInfo } from "@/lib/types";

type UpdateState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "up-to-date" }
  | { kind: "available"; info: UpdateInfo }
  | { kind: "error"; message: string };

export function UpdateModal({
  open: isOpen,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [state, setState] = useState<UpdateState>({ kind: "idle" });

  useEffect(() => {
    if (isOpen) {
      setState({ kind: "checking" });
      checkForUpdates()
        .then((result) => {
          if (result) {
            setState({ kind: "available", info: result });
          } else {
            setState({ kind: "up-to-date" });
          }
        })
        .catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : String(err);
          if (
            msg.toLowerCase().includes("network") ||
            msg.toLowerCase().includes("dns") ||
            msg.toLowerCase().includes("connection")
          ) {
            setState({
              kind: "error",
              message: "No internet connection",
            });
          } else if (msg.toLowerCase().includes("rate limit")) {
            setState({
              kind: "error",
              message: "GitHub rate limit reached — try again later",
            });
          } else {
            setState({ kind: "error", message: "Unable to check for updates" });
          }
        });
    } else {
      setState({ kind: "idle" });
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onOpenChange(false);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onOpenChange]);

  if (!isOpen) {
    return null;
  }

  function handleDownload() {
    if (state.kind === "available") {
      open(state.info.download_url);
      onOpenChange(false);
    }
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: backdrop layer
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: backdrop layer
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onOpenChange(false);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          onOpenChange(false);
        }
      }}
    >
      <div className="w-[420px] rounded-lg border border-[#242928] bg-[#0B0E0D] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-bold text-[#E1E3E1] text-sm uppercase tracking-widest">
            {state.kind === "available"
              ? "Update Available"
              : "Check for Updates"}
          </h2>
          <button
            className="flex size-6 items-center justify-center rounded text-[#849585] hover:text-[#E1E3E1]"
            onClick={() => onOpenChange(false)}
            type="button"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="mb-4 text-[#849585] text-sm">
          Current version:{" "}
          <span className="font-semibold text-[#E1E3E1]">v{APP_VERSION}</span>
        </div>

        {state.kind === "checking" && (
          <div className="flex items-center gap-2 py-6 text-[#849585] text-sm">
            <Loader2 className="size-4 animate-spin" />
            <span>Checking for updates...</span>
          </div>
        )}

        {state.kind === "up-to-date" && (
          <div className="py-6 text-center text-[#B9CBB9] text-sm">
            You&apos;re on the latest version
          </div>
        )}

        {state.kind === "available" && (
          <>
            <div className="mb-3 text-[#849585] text-sm">
              Latest version:{" "}
              <span className="font-semibold text-[#00FF88]">
                {state.info.version}
              </span>
            </div>

            {state.info.changelog && (
              <div className="mb-4">
                <div className="mb-2 border-[#242928] border-b pb-1 font-bold text-[#849585] text-[10px] uppercase tracking-widest">
                  What&apos;s New
                </div>
                <div className="max-h-[200px] overflow-y-auto whitespace-pre-line text-[#B9CBB9] text-sm leading-relaxed">
                  {state.info.changelog}
                </div>
              </div>
            )}
          </>
        )}

        {state.kind === "error" && (
          <div className="py-6 text-center text-[#FF4D4D] text-sm">
            {state.message}
          </div>
        )}

        <div className="mt-4 flex justify-end gap-2 border-[#242928] border-t pt-4">
          <button
            className="rounded-md border border-[#242928] px-4 py-2 font-bold text-[#849585] text-xs uppercase tracking-widest transition-colors hover:text-[#E1E3E1]"
            onClick={() => onOpenChange(false)}
            type="button"
          >
            Close
          </button>
          {state.kind === "available" && (
            <button
              className="rounded-md bg-[#00FF88] px-4 py-2 font-bold text-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90"
              onClick={handleDownload}
              type="button"
            >
              Download {state.info.version}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
