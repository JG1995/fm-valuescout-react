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

interface PlayerPitchPositionsProps {
  positions: string[];
}

export function PlayerPitchPositions({ positions }: PlayerPitchPositionsProps) {
  const playable = useMemo(() => new Set(positions), [positions]);

  return (
    <div className="relative aspect-[2/3] h-[120px] w-[80px] shrink-0 rounded border border-[#242928] bg-[#0A1A0D]">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute top-1/2 left-0 h-px w-full bg-[#242928]" />
        <div className="absolute top-1/2 left-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#242928]" />
        <div className="absolute top-1/2 left-1/2 h-px w-px -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#242928]" />
        <div className="absolute top-0 left-1/2 h-[18%] w-[44%] -translate-x-1/2 border border-[#242928] border-t-0" />
        <div className="absolute bottom-0 left-1/2 h-[18%] w-[44%] -translate-x-1/2 border border-[#242928] border-b-0" />
        <div className="absolute top-0 left-1/2 h-[8%] w-[22%] -translate-x-1/2 border border-[#242928] border-t-0" />
        <div className="absolute bottom-0 left-1/2 h-[8%] w-[22%] -translate-x-1/2 border border-[#242928] border-b-0" />
      </div>

      {POSITION_NODES.map(({ pos, x, y }) => {
        const isPlayable = playable.has(pos);
        return (
          <div
            className="absolute flex flex-col items-center"
            key={pos}
            style={{
              left: `${x}%`,
              top: `${y}%`,
              transform: "translate(-50%, -50%)",
            }}
          >
            <span
              className={
                isPlayable
                  ? "h-2.5 w-2.5 rounded-full bg-[#00FF88] shadow-[0_0_6px_rgba(0,255,136,0.4)]"
                  : "h-1.5 w-1.5 rounded-full border border-[#242928] bg-[#1A1F1E]"
              }
            />
          </div>
        );
      })}
    </div>
  );
}
