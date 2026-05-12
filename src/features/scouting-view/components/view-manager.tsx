import { Check, Plus, Save, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import type { ScoutingView } from "@/features/scouting-view/types/views";
import { useScoutingStore } from "@/stores/scouting-store";

export interface ViewManagerProps {
  onLoadView: (view: ScoutingView) => void;
}

export function ViewManager({ onLoadView }: ViewManagerProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newName, setNewName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const views = useScoutingStore((s) => s.views);
  const activeViewId = useScoutingStore((s) => s.activeViewId);
  const isViewModified = useScoutingStore((s) => s.isViewModified);
  const saveView = useScoutingStore((s) => s.saveView);
  const deleteView = useScoutingStore((s) => s.deleteView);

  function handleSave() {
    if (newName.trim().length === 0) {
      return;
    }
    saveView(newName.trim());
    setNewName("");
    setSaving(false);
  }

  function handleQuickSave() {
    if (activeViewId) {
      const current = views.find((v) => v.id === activeViewId);
      if (current) {
        saveView(current.name);
      }
    } else {
      setSaving(true);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }

  function handleLoad(view: ScoutingView) {
    setOpen(false);
    onLoadView(view);
  }

  function handleDelete(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    deleteView(id);
  }

  let buttonLabel = "Save View";
  if (activeViewId) {
    buttonLabel = isViewModified ? "Save" : "Saved";
  }

  return (
    <div className="relative flex flex-col gap-1">
      <span className="font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest">
        Views
      </span>
      <div className="flex gap-1">
        <button
          className="flex h-7 items-center gap-1.5 rounded-md border border-[#242928] bg-[#1A1F1E] px-3 text-[#E1E3E1] text-sm transition-colors hover:border-[#00FF88]/30"
          onClick={handleQuickSave}
          type="button"
        >
          {activeViewId ? (
            <Save className="size-3.5 text-[#849585]" />
          ) : (
            <Plus className="size-3.5 text-[#849585]" />
          )}
          <span>{buttonLabel}</span>
        </button>

        <button
          className="flex h-7 items-center gap-1 rounded-md border border-[#242928] bg-[#1A1F1E] px-2 text-[#E1E3E1] text-sm transition-colors hover:border-[#00FF88]/30"
          onClick={() => setOpen(!open)}
          type="button"
        >
          <span className="text-[#849585] text-xs">{views.length}</span>
        </button>
      </div>

      {saving && (
        <div className="absolute top-full left-0 z-50 mt-1 w-56 rounded-md border border-[#242928] bg-[#1A1F1E] p-2 shadow-lg">
          <input
            className="w-full rounded border border-[#242928] bg-[#0B0E0D] px-2 py-1 text-[#E1E3E1] text-sm outline-none focus:border-[#00FF88]/50"
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleSave();
              }
              if (e.key === "Escape") {
                setSaving(false);
              }
            }}
            placeholder="View name..."
            ref={inputRef}
            type="text"
            value={newName}
          />
          <div className="mt-1 flex justify-end gap-1">
            <button
              className="rounded px-2 py-1 text-[#849585] text-xs hover:text-[#E1E3E1]"
              onClick={() => setSaving(false)}
              type="button"
            >
              Cancel
            </button>
            <button
              className="rounded bg-[#00FF88] px-2 py-1 text-black text-xs disabled:opacity-40"
              disabled={newName.trim().length === 0}
              onClick={handleSave}
              type="button"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {open && views.length > 0 && (
        <div className="absolute top-full left-0 z-50 mt-1 w-64 rounded-md border border-[#242928] bg-[#1A1F1E] py-1 shadow-lg">
          {views.map((view) => {
            const isActive = view.id === activeViewId;
            return (
              <button
                className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-[#00FF88]/5 ${
                  isActive ? "text-[#E1E3E1]" : "text-[#849585]"
                }`}
                key={view.id}
                onClick={() => handleLoad(view)}
                type="button"
              >
                {isActive && (
                  <Check className="size-3.5 shrink-0 text-[#00FF88]" />
                )}
                <span className="flex-1 truncate">{view.name}</span>
                <button
                  aria-label={`Delete view ${view.name}`}
                  className="shrink-0 rounded p-0.5 text-[#849585] hover:text-[#FF4D4D]"
                  onClick={(e) => handleDelete(e, view.id)}
                  type="button"
                >
                  <Trash2 className="size-3" />
                </button>
              </button>
            );
          })}
        </div>
      )}

      {open && views.length === 0 && (
        <div className="absolute top-full left-0 z-50 mt-1 w-64 rounded-md border border-[#242928] bg-[#1A1F1E] px-3 py-4 text-center text-[#849585] text-xs shadow-lg">
          No saved views yet
        </div>
      )}
    </div>
  );
}
