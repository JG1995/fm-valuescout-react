import { useEffect, useRef, useState } from "react";
import { formatPosition } from "@/util";

interface PercentileToggleProps {
  mode: "all" | "position";
  onModeChange: (mode: "all" | "position") => void;
  onPositionChange: (pos: string | null) => void;
  positions: string[];
  selectedPosition: string | null;
}

export function PercentileToggle({
  mode,
  onModeChange,
  positions,
  selectedPosition,
  onPositionChange,
}: PercentileToggleProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const currentLabel = formatPosition(selectedPosition ?? positions[0] ?? "");

  return (
    <div className="flex items-center gap-4 text-sm">
      <span className="font-medium text-[#849585] text-xs uppercase tracking-wider">
        Percentile comparison:
      </span>

      <button
        className={`rounded-md border px-3 py-1.5 text-xs transition-colors ${
          mode === "all"
            ? "border-[#00FF88] bg-[#00FF88]/10 text-[#00FF88]"
            : "border-[#242928] text-[#849585] hover:border-[#3a3f3d] hover:text-[#E1E3E1]"
        }`}
        onClick={() => onModeChange("all")}
        type="button"
      >
        All Players
      </button>

      <div className="relative" ref={ref}>
        <button
          className={`rounded-md border px-3 py-1.5 text-xs transition-colors ${
            mode === "position"
              ? "border-[#00FF88] bg-[#00FF88]/10 text-[#00FF88]"
              : "border-[#242928] text-[#849585] hover:border-[#3a3f3d] hover:text-[#E1E3E1]"
          }`}
          onClick={() => setOpen(!open)}
          type="button"
        >
          Position: {currentLabel}
        </button>

        {open && (
          <div className="absolute top-full left-0 z-20 mt-1 w-44 overflow-hidden rounded-md border border-[#242928] bg-[#1A1F1E] shadow-lg">
            {positions.map((pos) => (
              <button
                className={`block w-full px-3 py-2 text-left text-xs transition-colors hover:bg-[#242928] ${
                  mode === "position" && selectedPosition === pos
                    ? "text-[#00FF88]"
                    : "text-[#E1E3E1]"
                }`}
                key={pos}
                onClick={() => {
                  onModeChange("position");
                  onPositionChange(pos);
                  setOpen(false);
                }}
                type="button"
              >
                {formatPosition(pos)}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
