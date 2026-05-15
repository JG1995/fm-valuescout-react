import { Check, Pencil, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ScoutingView } from "@/features/scouting-view/types/views";
import { useScoutingStore } from "@/stores/scouting-store";

interface ViewManageDialogProps {
  onLoadView: (view: ScoutingView) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function ViewManageDialog({
  open,
  onOpenChange,
  onLoadView,
}: ViewManageDialogProps) {
  const views = useScoutingStore((s) => s.views);
  const activeViewId = useScoutingStore((s) => s.activeViewId);
  const deleteView = useScoutingStore((s) => s.deleteView);
  const renameView = useScoutingStore((s) => s.renameView);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const editRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setEditingId(null);
      setConfirmDeleteId(null);
    }
  }, [open]);

  useEffect(() => {
    if (editingId) {
      setTimeout(() => editRef.current?.focus(), 50);
    }
  }, [editingId]);

  if (!open) {
    return null;
  }

  function startRename(view: ScoutingView) {
    setEditingId(view.id);
    setEditName(view.name);
    setConfirmDeleteId(null);
  }

  function confirmRename() {
    if (editingId && editName.trim()) {
      renameView(editingId, editName.trim());
    }
    setEditingId(null);
  }

  function handleDelete(id: string) {
    if (confirmDeleteId === id) {
      deleteView(id);
      setConfirmDeleteId(null);
    } else {
      setConfirmDeleteId(id);
    }
  }

  function handleLoad(view: ScoutingView) {
    onLoadView(view);
    onOpenChange(false);
  }

  function formatDate(ts: number) {
    return new Date(ts).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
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
      <div className="flex max-h-[70vh] w-[460px] flex-col rounded-lg border border-[#242928] bg-[#0B0E0D] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-bold text-[#E1E3E1] text-sm uppercase tracking-widest">
            Manage Views
          </h2>
          <button
            className="flex size-6 items-center justify-center rounded text-[#849585] hover:text-[#E1E3E1]"
            onClick={() => onOpenChange(false)}
            type="button"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {views.length === 0 ? (
            <p className="py-8 text-center text-[#849585] text-sm">
              No saved views yet
            </p>
          ) : (
            <div className="space-y-1">
              {views.map((view) => {
                const isActive = view.id === activeViewId;
                const isEditing = editingId === view.id;
                const isConfirmDelete = confirmDeleteId === view.id;
                return (
                  <div
                    className={`flex items-center gap-2 rounded-md border px-3 py-2 transition-colors ${
                      isActive
                        ? "border-[#00FF88]/20 bg-[#00FF88]/5"
                        : "border-transparent hover:bg-[#1A1F1E]"
                    }`}
                    key={view.id}
                  >
                    {isActive ? (
                      <Check className="size-3.5 shrink-0 text-[#00FF88]" />
                    ) : (
                      <span className="size-3.5 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <input
                          className="w-full rounded border border-[#00FF88]/50 bg-[#1A1F1E] px-2 py-1 text-[#E1E3E1] text-sm outline-none"
                          onBlur={confirmRename}
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              confirmRename();
                            }
                            if (e.key === "Escape") {
                              setEditingId(null);
                            }
                          }}
                          ref={editRef}
                          type="text"
                          value={editName}
                        />
                      ) : (
                        <button
                          className="truncate text-left text-[#E1E3E1] text-sm hover:underline"
                          onClick={() => handleLoad(view)}
                          type="button"
                        >
                          {view.name}
                        </button>
                      )}
                      <div className="mt-0.5 flex items-center gap-2 text-[#849585]/60 text-xs">
                        <span>{formatDate(view.createdAt)}</span>
                        <span>·</span>
                        <span>{view.displayColumns?.length ?? 0} columns</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {!isEditing && (
                        <button
                          aria-label="Rename view"
                          className="rounded p-1 text-[#849585] hover:text-[#E1E3E1]"
                          onClick={() => startRename(view)}
                          type="button"
                        >
                          <Pencil className="size-3" />
                        </button>
                      )}
                      {isConfirmDelete ? (
                        <button
                          aria-label="Confirm delete"
                          className="flex items-center gap-1 rounded p-1 text-[#FF4D4D]"
                          onClick={() => handleDelete(view.id)}
                          type="button"
                        >
                          <Trash2 className="size-3" />
                          <span className="text-[10px]">Confirm?</span>
                        </button>
                      ) : (
                        <button
                          aria-label="Delete view"
                          className="rounded p-1 text-[#849585] hover:text-[#FF4D4D]"
                          onClick={() => setConfirmDeleteId(view.id)}
                          type="button"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-4 flex justify-end border-[#242928] border-t pt-4">
          <button
            className="rounded-md border border-[#242928] px-4 py-2 font-bold text-[#849585] text-xs uppercase tracking-widest transition-colors hover:text-[#E1E3E1]"
            onClick={() => onOpenChange(false)}
            type="button"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
