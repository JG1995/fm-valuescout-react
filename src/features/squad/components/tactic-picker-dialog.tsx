import { Goal, Loader2, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { getTactics, setSquadTactic } from "@/lib/tauri";
import type { Tactic } from "@/lib/types";

interface TacticPickerDialogProps {
  onClose: () => void;
  onSelect: () => void;
  open: boolean;
  selectedTacticId: string | null;
}

export function TacticPickerDialog({
  open,
  onClose,
  onSelect,
  selectedTacticId,
}: TacticPickerDialogProps) {
  const [tactics, setTactics] = useState<Tactic[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) {
      return;
    }
    setLoading(true);
    setError("");
    getTactics()
      .then(setTactics)
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, [open]);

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

  async function handleSelect(tactic: Tactic) {
    try {
      await setSquadTactic(tactic.id);
      onSelect();
      onClose();
    } catch (e) {
      setError(String(e));
    }
  }

  function handleCreateNew() {
    onClose();
    navigate("/tactics");
  }

  if (!open) {
    return null;
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: backdrop layer
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: backdrop layer
    // biome-ignore lint/a11y/useKeyWithClickEvents: backdrop handles Escape via keydown listener
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-md rounded-lg border border-[#242928] bg-[#0B0E0D] p-6 shadow-2xl">
        <button
          className="absolute top-4 right-4 rounded-md p-1 text-[#849585] transition-colors hover:text-[#E1E3E1]"
          onClick={onClose}
          type="button"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="space-y-1">
          <h2 className="font-semibold text-[#E1E3E1] text-[20px] leading-tight tracking-tight">
            Select Tactic
          </h2>
          <p className="text-[#B9CBB9] text-sm">
            Choose a formation for your squad.
          </p>
        </div>

        <div className="mt-6 space-y-3">
          {loading && (
            <div className="flex items-center justify-center gap-2 py-8">
              <Loader2 className="h-5 w-5 animate-spin text-[#00FF88]" />
              <span className="text-[#B9CBB9] text-sm">Loading tactics…</span>
            </div>
          )}

          {error && (
            <div className="rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4">
              <p className="text-[#E1E3E1] text-sm">{error}</p>
            </div>
          )}

          {!(loading || error) && tactics.length === 0 && (
            <div className="py-8 text-center">
              <Goal className="mx-auto h-8 w-8 text-[#B9CBB9]" />
              <p className="mt-3 text-[#B9CBB9] text-sm">
                No tactics saved yet.
              </p>
            </div>
          )}

          {!(loading || error) &&
            tactics.map((tactic) => {
              const isSelected = tactic.id === selectedTacticId;
              return (
                <button
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-md border p-3 text-left transition-colors ${
                    isSelected
                      ? "border-[#00FF88]/50 bg-[#00FF88]/10"
                      : "border-[#242928] bg-[#191c1b] hover:border-[#00FF88]/30"
                  }`}
                  key={tactic.id}
                  onClick={() => handleSelect(tactic)}
                  type="button"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#0B0E0D]">
                    <Goal className="h-4 w-4 text-[#00FF88]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-[#E1E3E1] text-sm">
                      {tactic.name || "Untitled"}
                    </p>
                    <p className="text-[#849585] text-xs">
                      {tactic.nodes.length}{" "}
                      {tactic.nodes.length === 1 ? "player" : "players"}
                    </p>
                  </div>
                  {isSelected && (
                    <span className="shrink-0 rounded-full bg-[#00FF88] px-2 py-0.5 font-medium text-black text-xs">
                      Active
                    </span>
                  )}
                </button>
              );
            })}
        </div>

        <div className="mt-4">
          <button
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-[#242928] bg-transparent px-4 py-2.5 text-[#B9CBB9] text-sm transition-colors hover:border-[#00FF88]/30 hover:text-[#E1E3E1]"
            onClick={handleCreateNew}
            type="button"
          >
            <Plus className="h-4 w-4" />
            Create New Tactic
          </button>
        </div>
      </div>
    </div>
  );
}
