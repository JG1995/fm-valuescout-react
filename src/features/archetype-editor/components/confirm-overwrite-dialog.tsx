import { useEffect } from "react";

export interface ConfirmOverwriteDialogProps {
  archetypeName: string;
  onClose: () => void;
  onConfirm: () => void;
  open: boolean;
}

export function ConfirmOverwriteDialog({
  open,
  onClose,
  onConfirm,
  archetypeName,
}: ConfirmOverwriteDialogProps) {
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

  useEffect(() => {
    if (!open) {
      return;
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: backdrop layer
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: backdrop layer
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          onClose();
        }
      }}
    >
      <div className="w-[400px] rounded-lg border border-[#242928] bg-[#0B0E0D] p-6 shadow-2xl">
        <h2 className="font-bold text-[#E1E3E1] text-sm uppercase tracking-widest">
          Update Archetype
        </h2>
        <p className="mt-3 text-[#B9CBB9] text-sm leading-relaxed">
          You&rsquo;re about to update{" "}
          <span className="font-semibold text-[#E1E3E1]">{archetypeName}</span>.
          The existing definition will be replaced.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button
            className="rounded-md border border-[#242928] px-4 py-2 font-bold text-[#849585] text-xs uppercase tracking-widest transition-colors hover:text-[#E1E3E1]"
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="rounded-md bg-[#00FF88] px-4 py-2 font-bold text-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            type="button"
          >
            Update
          </button>
        </div>
      </div>
    </div>
  );
}
