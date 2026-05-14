import {
  ArrowRight,
  ChevronDown,
  Crosshair,
  Goal,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { TacticPickerDialog } from "@/features/squad/components/tactic-picker-dialog";
import { getSquadConfig, getTactics } from "@/lib/tauri";
import type { SquadConfig, Tactic } from "@/lib/types";

interface RecruitmentTarget {
  age: number;
  club: string;
  matchScore: number;
  name: string;
  position: string;
  priority: string;
  priorityClass: string;
  value: string;
}

const RECRUITMENT_TARGETS: RecruitmentTarget[] = [
  {
    age: 25,
    club: "Sporting CP",
    matchScore: 94,
    name: "V. Gy\u00f6keres",
    position: "ST",
    priority: "Critical Need",
    priorityClass: "bg-[#93000a]/20 text-[#ffb4ab]",
    value: "\u20ac65M",
  },
  {
    age: 23,
    club: "Bayern Mun.",
    matchScore: 89,
    name: "A. Davies",
    position: "LB",
    priority: "High Priority",
    priorityClass: "bg-[#454a49]/40 text-[#c3c7c6]",
    value: "\u20ac70M",
  },
  {
    age: 25,
    club: "Real Sociedad",
    matchScore: 85,
    name: "M. Zubimendi",
    position: "CM",
    priority: "Depth Required",
    priorityClass: "bg-[#454a49]/40 text-[#c3c7c6]",
    value: "\u20ac60M",
  },
];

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
        Squad Hub
      </h1>
      <p className="mt-1 text-[#B9CBB9] text-sm">
        First Team Overview &amp; Strategic Recruitment
      </p>

      <div className="mt-8 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="flex flex-col gap-4 xl:col-span-1">
          <div className="flex flex-col rounded-lg border border-[#242928] bg-[#191c1b] p-6">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-semibold text-[#E1E3E1] text-[18px] leading-tight tracking-tight">
                Squad Overview
              </h2>
              <Users className="h-5 w-5 text-[#00FF88]" />
            </div>
            <div className="grid flex-1 grid-cols-2 gap-3">
              <div className="flex flex-col items-center justify-center rounded bg-[#0B0E0D] p-4">
                <span className="mb-2 font-bold text-[#849585] text-[11px] uppercase tracking-widest">
                  Total Players
                </span>
                <span className="font-semibold text-[#E1E3E1] text-[28px] leading-tight tracking-tight">
                  24
                </span>
              </div>
              <div className="flex flex-col items-center justify-center rounded bg-[#0B0E0D] p-4">
                <span className="mb-2 font-bold text-[#849585] text-[11px] uppercase tracking-widest">
                  Avg Age
                </span>
                <span className="font-semibold text-[#E1E3E1] text-[28px] leading-tight tracking-tight">
                  26.4
                </span>
              </div>
            </div>
            <button
              className="mt-6 w-full cursor-pointer rounded-md bg-[#00FF88] px-5 py-2.5 font-bold text-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90"
              onClick={() => navigate("/squad/table")}
              type="button"
            >
              View Full Roster
            </button>
          </div>

          <div className="rounded-lg border border-[#242928] bg-[#191c1b] p-6">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-semibold text-[#E1E3E1] text-[18px] leading-tight tracking-tight">
                Current Tactics
              </h2>
              <Goal className="h-5 w-5 text-[#00FF88]" />
            </div>

            <div className="relative mb-6 flex h-28 items-center justify-center overflow-hidden rounded border border-[#242928] bg-[#0B0E0D]">
              <div
                className="absolute inset-0 opacity-[0.12]"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(0deg, transparent, transparent 15px, #849585 15px, #849585 16px)",
                }}
              />
              <div className="z-10 text-center">
                <span className="mb-1 block font-bold text-[#849585] text-[11px] uppercase tracking-widest">
                  Primary Formation
                </span>
                {selectedTactic ? (
                  <span className="font-semibold text-[#00FF88] text-[32px] leading-tight tracking-[-0.02em]">
                    {selectedTactic.name || "Untitled"}
                  </span>
                ) : (
                  <span className="font-semibold text-[#849585] text-[32px] leading-tight tracking-[-0.02em]">
                    &mdash;
                  </span>
                )}
              </div>
            </div>

            <div className="mb-6">
              <span className="mb-2 block font-bold text-[#849585] text-[11px] uppercase tracking-widest">
                Preferred Starting XI
              </span>
              <div className="flex items-center justify-between rounded border border-[#242928] bg-[#0B0E0D] p-3">
                <span className="text-[#E1E3E1] text-sm">
                  {selectedTactic
                    ? selectedTactic.name || "Untitled"
                    : "No tactic selected"}
                </span>
                <ChevronDown className="h-4 w-4 text-[#849585]" />
              </div>
            </div>

            <button
              className={`mb-4 flex w-full items-center justify-center gap-2 rounded-md border px-4 py-2.5 font-bold text-xs uppercase tracking-widest transition-colors ${
                selectedTactic
                  ? "cursor-pointer border-[#00FF88]/30 bg-[#00FF88]/10 text-[#00FF88] hover:bg-[#00FF88]/20"
                  : "cursor-not-allowed border-[#242928] text-[#849585] opacity-50"
              }`}
              disabled={!selectedTactic}
              onClick={() => {
                if (selectedTactic) {
                  navigate("/squad/lineup");
                }
              }}
              type="button"
            >
              <Sparkles className="h-4 w-4" />
              Run Lineup Optimizer
            </button>

            <button
              className="w-full cursor-pointer rounded-md border border-[#242928] px-4 py-2.5 font-bold text-[#849585] text-xs uppercase tracking-widest transition-colors hover:text-[#E1E3E1]"
              onClick={() => setDialogOpen(true)}
              type="button"
            >
              Manage Tactics
            </button>
          </div>
        </div>

        <div className="xl:col-span-2">
          <div className="flex h-full flex-col rounded-lg border border-[#242928] bg-[#191c1b] p-6">
            <div className="mb-6 flex items-start justify-between border-[#242928] border-b pb-4">
              <div>
                <h2 className="font-semibold text-[#E1E3E1] text-[18px] leading-tight tracking-tight">
                  Recruitment &amp; Upgrades
                </h2>
                <p className="mt-1 font-bold text-[#849585] text-[11px] uppercase tracking-widest">
                  Top Positional Needs
                </p>
              </div>
              <Crosshair className="h-5 w-5 shrink-0 text-[#00FF88]" />
            </div>

            <div className="flex flex-1 flex-col gap-4">
              {RECRUITMENT_TARGETS.map((target) => (
                <div
                  className="group rounded border border-[#242928] bg-[#0B0E0D] p-4 transition-colors hover:bg-[#1d201f]"
                  key={target.position}
                >
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded px-2 py-0.5 font-bold text-[11px] uppercase tracking-widest ${target.priorityClass}`}
                      >
                        {target.position}
                      </span>
                      <span className="font-medium text-[#E1E3E1] text-[13px]">
                        {target.priority}
                      </span>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#849585] transition-colors group-hover:text-[#00FF88]" />
                  </div>
                  <div className="flex items-center gap-4 rounded border border-[#242928] bg-[#191c1b] p-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-[#242928] bg-[#0B0E0D]">
                      <User className="h-6 w-6 text-[#849585]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-[#00FF88] text-[16px]">
                        {target.name}
                      </div>
                      <div className="mt-0.5 font-bold text-[#849585] text-[11px] uppercase tracking-widest">
                        {target.club} &bull; {target.age}y &bull; {target.value}{" "}
                        Est.
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="rounded border border-[#00FF88]/30 bg-[#00FF88]/10 px-2.5 py-1">
                        <span className="font-bold text-[#E1E3E1] text-[12px]">
                          {target.matchScore}
                        </span>
                        <span className="ml-1 font-bold text-[#849585] text-[11px] uppercase tracking-widest">
                          Match
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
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
