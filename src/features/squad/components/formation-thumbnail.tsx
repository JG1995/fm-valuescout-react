import type { FormationNode } from "@/lib/types";

interface FormationThumbnailProps {
  nodes: FormationNode[];
}

export function FormationThumbnail({ nodes }: FormationThumbnailProps) {
  return (
    <div className="relative aspect-[2/3] h-full w-full rounded border border-[#242928] bg-[#0A1A0D]">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute top-1/2 left-0 h-px w-full bg-[#242928]" />
        <div className="absolute top-1/2 left-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#242928]" />
        <div className="absolute top-1/2 left-1/2 h-px w-px -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#242928]" />
        <div className="absolute top-0 left-1/2 h-[18%] w-[44%] -translate-x-1/2 border border-[#242928] border-t-0" />
        <div className="absolute bottom-0 left-1/2 h-[18%] w-[44%] -translate-x-1/2 border border-[#242928] border-b-0" />
        <div className="absolute top-0 left-1/2 h-[8%] w-[22%] -translate-x-1/2 border border-[#242928] border-t-0" />
        <div className="absolute bottom-0 left-1/2 h-[8%] w-[22%] -translate-x-1/2 border border-[#242928] border-b-0" />
      </div>

      {nodes.map((node) => {
        const x = node.in_possession.x;
        const y = node.in_possession.y;
        return (
          <span
            className="absolute h-2 w-2 rounded-full border border-[#00FF88]/60 bg-[#00FF88]/30"
            key={node.id}
            style={{
              left: `${x}%`,
              top: `${y}%`,
              transform: "translate(-50%, -50%)",
            }}
          />
        );
      })}
    </div>
  );
}
