import { AlertCircle, ArrowLeft } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { MetricTabs } from "@/features/player-profile/components/metric-tabs";
import { PercentileToggle } from "@/features/player-profile/components/percentile-toggle";
import { ProfileHeader } from "@/features/player-profile/components/profile-header";
import { RadarChartPanel } from "@/features/player-profile/components/radar-chart";
import { usePlayerProfile } from "@/features/player-profile/hooks/use-player-profile";

export function PlayerPage() {
  const { uid } = useParams<{ uid: string }>();
  const navigate = useNavigate();
  const { data, status, error } = usePlayerProfile(Number(uid));
  const [selectedPosition, setSelectedPosition] = useState<string | null>(null);
  const [mode, setMode] = useState<"all" | "position">("all");

  if (status === "loading") {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-[#849585] text-sm">Loading player profile...</p>
      </div>
    );
  }

  if (status === "no-data" || status === "error" || !data) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-6">
        <div className="flex items-start gap-2 rounded-md border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF4D4D]" />
          <p className="text-[#E1E3E1] text-sm">
            {error ?? "Player not found."}
          </p>
        </div>
        <button
          className="inline-flex items-center gap-1 text-[#00FF88] text-sm hover:underline"
          onClick={() => navigate(-1)}
          type="button"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
      </div>
    );
  }

  const profile = data;
  const hasPositions = profile.positions_list.length > 0;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="shrink-0 border-[#242928] border-b px-6 py-3">
        <button
          className="inline-flex items-center gap-1 text-[#849585] text-xs transition-colors hover:text-[#E1E3E1]"
          onClick={() => navigate(-1)}
          type="button"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Transfers
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-6">
        <div className="flex gap-4">
          <div className="min-w-0 flex-1">
            <ProfileHeader profile={profile} />
          </div>
          <RadarChartPanel
            mode={mode}
            profile={profile}
            selectedPosition={selectedPosition}
          />
        </div>

        {hasPositions && (
          <PercentileToggle
            mode={mode}
            onModeChange={setMode}
            onPositionChange={setSelectedPosition}
            positions={profile.positions_list}
            selectedPosition={selectedPosition}
          />
        )}

        <MetricTabs
          mode={mode}
          profile={profile}
          selectedPosition={selectedPosition}
        />
      </div>
    </div>
  );
}

export const Component = PlayerPage;
