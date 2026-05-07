import PlayerTable from "@/features/scouting-view/player-table";

export function TransfersPage() {
  return (
    <div className="p-8">
      <div className="mb-6 space-y-1">
        <h1 className="font-semibold text-[#E1E3E1] text-[32px] leading-[1.2] tracking-tight">
          Transfers
        </h1>
        <p className="text-[#B9CBB9] text-base leading-[1.5]">
          Scout and evaluate player transfer targets.
        </p>
      </div>
      <PlayerTable />
    </div>
  );
}

export const Component = TransfersPage;
