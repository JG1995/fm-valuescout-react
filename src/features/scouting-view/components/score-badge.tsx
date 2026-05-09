import { getMetricTier } from "@/features/scouting-view/utils/formatting";

export function ScoreBadge({ value }: { value: number }) {
  const tier = getMetricTier(value);
  const styles: Record<string, string> = {
    elite: "bg-[#FFD700]/10 text-[#FFD700]",
    high: "bg-[#00FF88]/10 text-[#00FF88]",
    mid: "bg-[#8E9593]/10 text-[#8E9593]",
    low: "bg-[#FF4D4D]/10 text-[#FF4D4D]",
  };
  return (
    <div
      className={`inline-block min-w-[3rem] rounded px-2 py-1 text-center font-bold text-[12px] leading-none ${styles[tier]}`}
    >
      {value.toFixed(1)}
    </div>
  );
}
