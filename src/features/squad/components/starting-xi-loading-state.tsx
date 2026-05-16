import { Loader2 } from "lucide-react";

export function StartingXiLoadingState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24">
      <Loader2 className="h-8 w-8 animate-spin text-[#00FF88]" />
      <p className="text-[#B9CBB9] text-sm">Loading tactic…</p>
    </div>
  );
}
