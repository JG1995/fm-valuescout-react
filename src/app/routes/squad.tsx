import { Goal, Sparkles, Table } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { TacticPickerDialog } from "@/features/squad/components/tactic-picker-dialog";
import { getSquadConfig, getTactics } from "@/lib/tauri";
import type { SquadConfig, Tactic } from "@/lib/types";

export function SquadHubPage() {
  const navigate = useNavigate();
  const [config, setConfig] = useState<SquadConfig | null>(null);
  const [tactics, setTactics] = useState<Tactic[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);

  const loadConfig = useCallback(async () => {
    const c = await getSquadConfig();
    setConfig(c);
  }, []);

  const loadTactics = useCallback(async () => {
    const t = await getTactics();
    setTactics(t);
  }, []);

  useEffect(() => {
    loadConfig();
    loadTactics();
  }, [loadConfig, loadTactics]);

  const selectedTactic =
    config?.selected_tactic_id == null
      ? null
      : (tactics.find((t) => t.id === config.selected_tactic_id) ?? null);

  return (
    <div className="p-6">
      <h1 className="font-semibold text-[#E1E3E1] text-[24px] leading-tight tracking-tight">
        Squad
      </h1>
      <p className="mt-1 text-[#B9CBB9] text-sm">
        Analyze and manage your first team from a single hub.
      </p>

      <div className="mt-8 grid gap-4">
        <button
          className="flex cursor-pointer items-start gap-4 rounded-lg border border-[#242928] bg-[#191c1b] p-6 text-left transition-colors hover:border-[#00FF88]/50 hover:bg-[#1d201f]"
          onClick={() => setDialogOpen(true)}
          type="button"
        >
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#0B0E0D]">
            <Goal className="h-5 w-5 text-[#00FF88]" />
          </div>
          <div>
            <p className="font-semibold text-[#E1E3E1] text-lg">
              {selectedTactic ? selectedTactic.name || "Untitled" : "Tactic"}
            </p>
            <p className="mt-1 text-[#B9CBB9] text-sm">
              {selectedTactic
                ? `${selectedTactic.nodes.length} ${selectedTactic.nodes.length === 1 ? "player" : "players"}`
                : "Select a formation and archetype assignments for your squad"}
            </p>
          </div>
        </button>

        <button
          className="flex cursor-pointer items-start gap-4 rounded-lg border border-[#242928] bg-[#191c1b] p-6 text-left transition-colors hover:border-[#00FF88]/50 hover:bg-[#1d201f]"
          onClick={() => navigate("/squad/table")}
          type="button"
        >
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#0B0E0D]">
            <Table className="h-5 w-5 text-[#00FF88]" />
          </div>
          <div>
            <p className="font-semibold text-[#E1E3E1] text-lg">Squad Table</p>
            <p className="mt-1 text-[#B9CBB9] text-sm">
              Score your players against archetypes in a sortable, filterable
              table.
            </p>
          </div>
        </button>

        {selectedTactic && (
          <button
            className="flex cursor-pointer items-start gap-4 rounded-lg border border-[#242928] bg-[#191c1b] p-6 text-left transition-colors hover:border-[#00FF88]/50 hover:bg-[#1d201f]"
            onClick={() => navigate("/squad/lineup")}
            type="button"
          >
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#0B0E0D]">
              <Sparkles className="h-5 w-5 text-[#00FF88]" />
            </div>
            <div>
              <p className="font-semibold text-[#E1E3E1] text-lg">
                Lineup Optimizer
              </p>
              <p className="mt-1 text-[#B9CBB9] text-sm">
                Find the best squad lineup for{" "}
                {selectedTactic.name || "your tactic"}.
              </p>
            </div>
          </button>
        )}
      </div>

      <TacticPickerDialog
        onClose={() => setDialogOpen(false)}
        onSelect={() => {
          loadConfig();
          loadTactics();
        }}
        open={dialogOpen}
        selectedTacticId={config?.selected_tactic_id ?? null}
      />
    </div>
  );
}

export const Component = SquadHubPage;
