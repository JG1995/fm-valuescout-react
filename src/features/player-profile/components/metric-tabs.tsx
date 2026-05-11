import { useState } from "react";
import { METRIC_CATEGORIES } from "@/features/player-profile/constants/metric-categories";
import type { PlayerProfile } from "@/lib/types";
import { MetricCategoryPanel } from "./metric-category-panel";

interface MetricTabsProps {
  mode: "all" | "position";
  profile: PlayerProfile;
  selectedPosition: string | null;
}

const CATEGORY_KEYS = Object.keys(METRIC_CATEGORIES);
const DEFAULT_TAB = CATEGORY_KEYS[0] ?? "Attacking & Finishing";

export function MetricTabs({
  profile,
  mode,
  selectedPosition,
}: MetricTabsProps) {
  const [activeTab, setActiveTab] = useState(DEFAULT_TAB);

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex gap-1 overflow-x-auto">
        {CATEGORY_KEYS.map((cat) => (
          <button
            className={`shrink-0 rounded-md px-3 py-1.5 font-medium text-xs transition-colors ${
              activeTab === cat
                ? "bg-[#00FF88]/10 text-[#00FF88]"
                : "text-[#849585] hover:bg-[#1A1F1E] hover:text-[#E1E3E1]"
            }`}
            key={cat}
            onClick={() => setActiveTab(cat)}
            type="button"
          >
            {cat}
          </button>
        ))}
      </div>

      {CATEGORY_KEYS.map((cat) => (
        <div className={activeTab === cat ? "block" : "hidden"} key={cat}>
          <MetricCategoryPanel
            category={cat}
            metrics={METRIC_CATEGORIES[cat] ?? []}
            profile={profile}
            selectedPosition={selectedPosition}
            showPositionPct={mode === "position"}
          />
        </div>
      ))}
    </div>
  );
}
