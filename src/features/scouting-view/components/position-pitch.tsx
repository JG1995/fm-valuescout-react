import { useMemo } from "react";

const POSITION_NODES: { pos: string; x: number; y: number }[] = [
  { pos: "GK", x: 50, y: 93 },
  { pos: "D_L", x: 15, y: 82 },
  { pos: "D_C", x: 50, y: 82 },
  { pos: "D_R", x: 85, y: 82 },
  { pos: "WB_L", x: 15, y: 65 },
  { pos: "DM", x: 50, y: 65 },
  { pos: "WB_R", x: 85, y: 65 },
  { pos: "M_L", x: 15, y: 45 },
  { pos: "M_C", x: 50, y: 45 },
  { pos: "M_R", x: 85, y: 45 },
  { pos: "AM_L", x: 15, y: 25 },
  { pos: "AM_C", x: 50, y: 25 },
  { pos: "AM_R", x: 85, y: 25 },
  { pos: "ST", x: 50, y: 8 },
];

interface PositionPitchProps {
  disabled?: boolean;
  onTogglePosition: (pos: string) => void;
  selectedPositions: string[];
}

function formatPos(pos: string): string {
  return pos.replace("_", " ");
}

export function PositionPitch({
  selectedPositions,
  onTogglePosition,
  disabled,
}: PositionPitchProps) {
  const selectedSet = useMemo(
    () => new Set(selectedPositions),
    [selectedPositions]
  );

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-[#242928] bg-[#111413]">
      <button
        className="flex min-h-0 flex-1 cursor-default items-center justify-center border-0 bg-[#0A1A0D] p-4"
        type="button"
      >
        <div className="relative aspect-[2/3] w-full max-w-xs border-2 border-[#242928]">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute top-1/2 left-0 h-px w-full bg-[#242928]" />
            <div className="absolute top-1/2 left-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#242928]" />
            <div className="absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#242928]" />
            <div className="absolute top-0 left-1/2 h-[22%] w-[55%] -translate-x-1/2 border-2 border-[#242928] border-t-0" />
            <div className="absolute bottom-0 left-1/2 h-[22%] w-[55%] -translate-x-1/2 border-2 border-[#242928] border-b-0" />
            <div className="absolute top-0 left-1/2 h-[10%] w-[28%] -translate-x-1/2 border-2 border-[#242928] border-t-0" />
            <div className="absolute bottom-0 left-1/2 h-[10%] w-[28%] -translate-x-1/2 border-2 border-[#242928] border-b-0" />
          </div>

          {POSITION_NODES.map(({ pos, x, y }) => {
            const isSelected = selectedSet.has(pos);
            return (
              <button
                className={`absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 transition-colors ${
                  isSelected
                    ? "border-[#00FF88] bg-[#00FF88]/10 shadow-[0_0_12px_rgba(0,255,136,0.2)]"
                    : "border-[#242928] bg-[#1A1F1E] hover:border-[#849585]"
                }`}
                key={pos}
                onClick={() => !disabled && onTogglePosition(pos)}
                style={{ left: `${x}%`, top: `${y}%` }}
                type="button"
              >
                <span
                  className={`select-none font-bold text-[10px] ${
                    isSelected ? "text-[#00FF88]" : "text-[#849585]"
                  } ${disabled ? "opacity-50" : ""}`}
                >
                  {formatPos(pos)}
                </span>
              </button>
            );
          })}
        </div>
      </button>

      <div className="border-[#242928] border-t bg-[#1A1F1E] px-3 py-1.5">
        <p className="text-[#849585] text-[10px]">
          {selectedPositions.length === 0
            ? "Click nodes to select positions"
            : `${selectedPositions.length} position${selectedPositions.length > 1 ? "s" : ""} selected`}
        </p>
      </div>
    </div>
  );
}
