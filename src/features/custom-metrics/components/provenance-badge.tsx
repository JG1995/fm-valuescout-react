import type { MetricProvenance } from "@/lib/types";

export function ProvenanceBadge({
  provenance,
  source,
}: {
  provenance?: MetricProvenance;
  source?: string | null;
}) {
  if (provenance === "preset") {
    const label = source ?? "Preset";
    return (
      <span className="ml-1.5 inline-block shrink-0 whitespace-nowrap rounded bg-[#00FF88]/15 px-1.5 py-0.5 font-semibold text-[#00FF88]/70 text-[9px] uppercase tracking-wider">
        {label}
      </span>
    );
  }
  return null;
}
