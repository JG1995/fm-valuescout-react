import { ZONES } from "../utils/zone-map";

interface ZoneGridOverlayProps {
  activeZoneId: string | null;
}

const ROW_LINES = [15, 35, 55, 75, 90] as const;
const MAIN_COL_LINES = [30, 70] as const;
const SUB_COL_LINES = [43, 57] as const;

export function ZoneGridOverlay({ activeZoneId }: ZoneGridOverlayProps) {
  const activeZone = activeZoneId
    ? (ZONES.find((z) => z.id === activeZoneId) ?? null)
    : null;

  return (
    <div className="pointer-events-none absolute inset-0">
      {ROW_LINES.map((y) => (
        <div
          className="absolute left-0 h-px w-full bg-[#242928]/60"
          key={`row-${y}`}
          style={{ top: `${y}%` }}
        />
      ))}

      {MAIN_COL_LINES.map((x) => (
        <div
          className="absolute top-0 w-px bg-[#242928]/60"
          key={`col-${x}`}
          style={{ left: `${x}%`, height: "90%" }}
        />
      ))}

      {SUB_COL_LINES.map((x) => (
        <div
          className="absolute top-0 w-px bg-[#242928]/35"
          key={`subcol-${x}`}
          style={{ left: `${x}%`, height: "90%" }}
        />
      ))}

      {activeZone && (
        <div
          className="absolute border border-[#00FF88]/25 bg-[#00FF88]/8"
          style={{
            left: `${activeZone.xMin}%`,
            top: `${activeZone.yMin}%`,
            width: `${activeZone.xMax - activeZone.xMin}%`,
            height: `${activeZone.yMax - activeZone.yMin}%`,
          }}
        />
      )}
    </div>
  );
}
