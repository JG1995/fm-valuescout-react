import { Plus } from "lucide-react";
import type { Tactic } from "@/lib/types";

interface TacticsListProps {
  activeTacticId: string | null;
  loading: boolean;
  onCreateNew: () => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onSelect: (id: string) => void;
  tactics: Tactic[];
}

export function TacticsList({
  tactics,
  activeTacticId,
  loading,
  onCreateNew,
  onSelect,
  onDuplicate,
  onDelete,
}: TacticsListProps) {
  return (
    <aside className="flex w-[22rem] flex-shrink-0 flex-col overflow-hidden rounded-lg border border-[#242928] bg-[#111413]">
      <div className="mb-3 flex items-center justify-between p-4 pb-0">
        <h2 className="font-semibold text-[#849585] text-[10px] uppercase tracking-widest">
          Saved Tactics
        </h2>
        <button
          className="rounded-md bg-[#00FF88] px-2 py-2 font-bold text-[10px] text-black uppercase tracking-widest transition-opacity hover:opacity-90"
          onClick={onCreateNew}
          type="button"
        >
          <Plus className="size-3" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {loading && (
          <p className="p-4 text-center text-[#849585] text-[13px]">
            Loading...
          </p>
        )}
        {!loading && tactics.length === 0 && (
          <p className="p-4 text-center text-[#849585] text-[13px]">
            No tactics yet. Click + to create one.
          </p>
        )}
        <div className="flex flex-col gap-1">
          {tactics.map((tactic) => {
            const isActive = tactic.id === activeTacticId;
            return (
              <TacticItem
                isActive={isActive}
                key={tactic.id}
                onDelete={() => onDelete(tactic.id)}
                onDuplicate={() => onDuplicate(tactic.id)}
                onSelect={() => onSelect(tactic.id)}
                tactic={tactic}
              />
            );
          })}
        </div>
      </div>
    </aside>
  );
}

function TacticItem({
  tactic,
  isActive,
  onSelect,
  onDuplicate,
  onDelete,
}: {
  tactic: Tactic;
  isActive: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  return (
    <button
      className={`group relative w-full rounded-md p-3 text-left transition-colors ${
        isActive
          ? "border border-[#242928] border-l-2 border-l-[#00FF88] bg-[#1A1F1E]"
          : "border border-[#242928] bg-transparent hover:bg-[#1A1F1E]"
      }`}
      onClick={onSelect}
      type="button"
    >
      <div className="mb-1.5 flex items-start justify-between">
        <h4
          className={`font-medium text-[13px] ${
            isActive ? "text-[#E1E3E1]" : "text-[#849585]"
          }`}
        >
          {tactic.name || "Untitled"}
        </h4>

        <div className="flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            aria-label="Duplicate tactic"
            className="rounded p-1 text-[#849585] transition-colors hover:text-[#00FF88]"
            onClick={(e) => {
              e.stopPropagation();
              onDuplicate();
            }}
            type="button"
          >
            <CopyIcon />
          </button>
          <button
            aria-label="Delete tactic"
            className="rounded p-1 text-[#849585] transition-colors hover:text-[#FF4D4D]"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            type="button"
          >
            <TrashIcon />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="rounded border border-[#242928] bg-[#0B0E0D] px-2 py-0.5 font-bold text-[#849585] text-[9px] uppercase tracking-wider">
          {tactic.nodes.length} players
        </span>
        {isActive && (
          <span className="rounded border border-[#00FF88]/30 bg-[#00FF88]/10 px-2 py-0.5 font-bold text-[#00FF88] text-[9px] uppercase tracking-wider">
            Editing
          </span>
        )}
      </div>
    </button>
  );
}

function CopyIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="14"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width="14"
    >
      <title>Copy</title>
      <rect height="13" rx="2" ry="2" width="13" x="9" y="9" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="14"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width="14"
    >
      <title>Delete</title>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}
