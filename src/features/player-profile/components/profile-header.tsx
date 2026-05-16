import { PlayerPitchPositions } from "@/features/player-profile/components/player-pitch-positions";
import { RadarChartPanel } from "@/features/player-profile/components/radar-chart";
import { TacticalFitGauge } from "@/features/player-profile/components/tactical-fit-gauge";
import {
  formatApps,
  formatValue,
} from "@/features/scouting-view/utils/formatting";
import { nationToFlagClass } from "@/lib/nations";
import type { PlayerProfile, TacticalFitData } from "@/lib/types";

function footednessLabel(left: string, right: string): string {
  if (left === "Yes" && right === "Yes") {
    return "Both";
  }
  if (left === "Yes") {
    return "L only";
  }
  if (right === "Yes") {
    return "R only";
  }
  return "";
}

interface ProfileHeaderProps {
  mode: "all" | "position";
  profile: PlayerProfile;
  selectedPosition: string | null;
  tacticalFit: TacticalFitData & { loading: boolean };
}

export function ProfileHeader({
  profile,
  mode,
  selectedPosition,
  tacticalFit,
}: ProfileHeaderProps) {
  const mainFlag = nationToFlagClass(profile.nation);
  const secondFlag = profile.second_nation
    ? nationToFlagClass(profile.second_nation)
    : null;

  return (
    <section className="flex flex-wrap items-center gap-6 rounded-lg border border-[#242928] bg-[#111413] p-5 lg:flex-nowrap">
      <div className="min-w-[280px] flex-1">
        <div className="mb-2 flex items-center gap-3">
          <div className="flex shrink-0 items-center gap-1 pt-0.5">
            {mainFlag ? (
              <span className={`${mainFlag} text-lg`} title={profile.nation} />
            ) : (
              <span className="text-[#849585] text-sm">{profile.nation}</span>
            )}
            {secondFlag && (
              <span
                className={`${secondFlag} text-lg`}
                title={profile.second_nation ?? undefined}
              />
            )}
          </div>
          <div>
            <h1 className="font-semibold text-[#E1E3E1] text-xl leading-tight tracking-tight">
              {profile.name}
            </h1>
            <div className="flex items-center gap-1.5 text-[#849585] text-xs">
              <span>Age: {profile.age}</span>
              <span className="text-[#4A5A4A]">&middot;</span>
              <span>{profile.height}cm</span>
              <span className="text-[#4A5A4A]">&middot;</span>
              <span>
                {footednessLabel(profile.left_foot, profile.right_foot)}
              </span>
              <span className="text-[#4A5A4A]">&middot;</span>
              <span className="text-[#B9CBB9]">{profile.club}</span>
              {profile.division && (
                <>
                  <span className="text-[#4A5A4A]">&middot;</span>
                  <span
                    className="cursor-default text-[#B9CBB9] underline decoration-dotted underline-offset-2"
                    title={`League Modifier: ${profile.league_multiplier.toFixed(2)}`}
                  >
                    {profile.division}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="rounded border border-[#242928] bg-[#282b29] px-2 py-0.5 font-bold text-[#B9CBB9] text-xs">
            {profile.positions}
          </span>
          {profile.current_ability != null && (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-[#849585]">CA:</span>
              <span className="font-medium text-[#E1E3E1]">
                {profile.current_ability}
                <span className="text-[#849585]">
                  /{profile.potential_ability ?? "\u2014"}
                </span>
              </span>
            </div>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-[#242928]/30 border-t pt-3 text-[11px]">
          <div className="flex flex-col">
            <span className="font-bold text-[#849585] uppercase tracking-[0.05em]">
              Ability
            </span>
            <span className="text-[#E1E3E1]">
              {profile.current_ability == null ? (
                "\u2014"
              ) : (
                <>
                  <span className="font-bold text-[#00FF88]">
                    {profile.current_ability}
                  </span>
                  /{profile.potential_ability ?? "\u2014"} CA
                </>
              )}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-[#849585] uppercase tracking-[0.05em]">
              Market Value
            </span>
            <span className="font-medium text-[#E1E3E1]">
              {formatValue(profile.transfer_value)}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-[#849585] uppercase tracking-[0.05em]">
              Wage
            </span>
            <span className="text-[#E1E3E1]">
              {profile.wage == null
                ? "\u2014"
                : `\u20AC${profile.wage.toLocaleString()}/w`}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-[#849585] uppercase tracking-[0.05em]">
              Contract
            </span>
            <span className="text-[#E1E3E1]">
              {profile.contract_expiry ?? "\u2014"}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-[#849585] uppercase tracking-[0.05em]">
              Apps
            </span>
            <span className="text-[#E1E3E1]">
              {formatApps(profile.appearances_start, profile.appearances_sub)}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-[#849585] uppercase tracking-[0.05em]">
              Avg Rating
            </span>
            <span className="font-bold text-[#00FF88]">
              {profile.average_rating.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center border-[#242928]/30 border-r border-l px-6 py-2">
        <PlayerPitchPositions positions={profile.positions_list} />
      </div>

      <div className="flex items-center border-[#242928]/30 border-r border-l px-6 py-2">
        <TacticalFitGauge
          fit={tacticalFit.fit}
          loading={tacticalFit.loading}
          reason={tacticalFit.reason}
        />
      </div>

      <div className="mr-auto shrink-0">
        <RadarChartPanel
          mode={mode}
          profile={profile}
          selectedPosition={selectedPosition}
          unstyled
        />
      </div>
    </section>
  );
}
