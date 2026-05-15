import { useRef, useState } from "react";
import { useScoutingStore } from "@/stores/scouting-store";

interface ViewSavePopoverProps {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function ViewSavePopover({ open, onOpenChange }: ViewSavePopoverProps) {
  const saveView = useScoutingStore((s) => s.saveView);
  const [name, setName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  if (!open) {
    return null;
  }

  function handleSave() {
    if (name.trim().length === 0) {
      return;
    }
    saveView(name.trim());
    setName("");
    onOpenChange(false);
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
      <div className="w-72 rounded-md border border-[#242928] bg-[#1A1F1E] p-4 shadow-lg">
        <h3 className="mb-3 font-bold text-[#E1E3E1] text-sm uppercase tracking-widest">
          Save View
        </h3>
        <input
          className="w-full rounded border border-[#242928] bg-[#0B0E0D] px-2 py-1.5 text-[#E1E3E1] text-sm outline-none placeholder:text-[#849585] focus:border-[#00FF88]/50"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              handleSave();
            }
            if (e.key === "Escape") {
              onOpenChange(false);
            }
          }}
          placeholder="View name..."
          ref={(el) => {
            inputRef.current = el;
            setTimeout(() => el?.focus(), 50);
          }}
          type="text"
          value={name}
        />
        <div className="mt-3 flex justify-end gap-2">
          <button
            className="rounded px-3 py-1.5 text-[#849585] text-xs hover:text-[#E1E3E1]"
            onClick={() => onOpenChange(false)}
            type="button"
          >
            Cancel
          </button>
          <button
            className="rounded bg-[#00FF88] px-3 py-1.5 font-bold text-black text-xs disabled:opacity-40"
            disabled={name.trim().length === 0}
            onClick={handleSave}
            type="button"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
