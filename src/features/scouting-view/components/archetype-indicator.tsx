interface ArchetypeIndicatorProps {
  archetypeName: string | null;
  onClick: () => void;
  phaseLabel: "IP" | "OOP";
  positions: string[];
}

function formatPos(pos: string): string {
  return pos.replace("_", " ");
}

export function ArchetypeIndicator({
  phaseLabel,
  positions,
  archetypeName,
  onClick,
}: ArchetypeIndicatorProps) {
  const isIP = phaseLabel === "IP";
  const posLabel =
    positions.length > 0 ? positions.map(formatPos).join(", ") : "—";

  const textColor = isIP ? "text-[#00FF88]" : "text-[#8B9FFF]";
  const borderColor = isIP ? "border-[#00FF88]/25" : "border-[#8B9FFF]/25";
  const bgColor = isIP ? "bg-[#00FF88]/8" : "bg-[#8B9FFF]/8";
  const hoverBorderColor = isIP
    ? "hover:border-[#00FF88]/50"
    : "hover:border-[#8B9FFF]/50";

  return (
    <button
      className={`rounded-md border ${borderColor} ${bgColor} px-3 py-1.5 font-bold text-xs uppercase tracking-widest transition-colors ${textColor} ${hoverBorderColor}`}
      onClick={onClick}
      type="button"
    >
      {phaseLabel}: {posLabel}
      {archetypeName ? ` - ${archetypeName}` : ""}
    </button>
  );
}
