import { Table } from "lucide-react";
import { useNavigate } from "react-router";

export function SquadHubPage() {
  const navigate = useNavigate();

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
      </div>
    </div>
  );
}

export const Component = SquadHubPage;
