import { X } from "lucide-react";
import { useEffect } from "react";

interface OptimizerWarningModalProps {
  onClose: () => void;
  onConfirm: () => void;
  open: boolean;
}

export function OptimizerWarningModal({
  open,
  onClose,
  onConfirm,
}: OptimizerWarningModalProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: backdrop layer
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: backdrop layer
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape handled via keydown listener
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-sm rounded-lg border border-[#242928] bg-[#0B0E0D] p-6 shadow-2xl">
        <button
          className="absolute top-4 right-4 rounded-md p-1 text-[#849585] transition-colors hover:text-[#E1E3E1]"
          onClick={onClose}
          type="button"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="space-y-1">
          <h2 className="font-semibold text-[#E1E3E1] text-[18px] leading-tight tracking-tight">
            Overwrite 1st Choices?
          </h2>
          <p className="text-[#B9CBB9] text-sm">
            This will replace all 1st-choice selections with the
            optimizer&apos;s results. Your 2nd, 3rd, and 4th priority picks will
            be preserved.
          </p>
        </div>
        <div className="mt-6 flex gap-3">
          <button
            className="flex-1 cursor-pointer rounded-md border border-[#242928] px-4 py-2 font-bold text-[#849585] text-xs uppercase tracking-widest transition-colors hover:text-[#E1E3E1]"
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="flex-1 cursor-pointer rounded-md bg-[#00FF88] px-4 py-2 font-bold text-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90"
            onClick={onConfirm}
            type="button"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
