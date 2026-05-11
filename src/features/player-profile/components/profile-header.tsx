import {
  formatApps,
  formatValue,
} from "@/features/scouting-view/utils/formatting";
import { nationToFlagClass } from "@/lib/nations";
import type { PlayerProfile } from "@/lib/types";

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

export function ProfileHeader({ profile }: { profile: PlayerProfile }) {
  const mainFlag = nationToFlagClass(profile.nation);
  const secondFlag = profile.second_nation
    ? nationToFlagClass(profile.second_nation)
    : null;

  return (
    <div className="rounded-lg border border-[#242928] bg-[#111413] p-5">
      <div className="flex items-start gap-3">
        <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
          {mainFlag ? (
            <span className={`${mainFlag} text-lg`} title={profile.nation} />
          ) : (
            <span className="text-[#849585] text-sm">{profile.nation}</span>
          )}
          {secondFlag && (
            <span
              className={`${secondFlag} text-base`}
              style={{ opacity: 0.7 }}
              title={profile.second_nation ?? undefined}
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-3">
            <h1 className="font-semibold text-[#E1E3E1] text-xl leading-tight tracking-tight">
              {profile.name}
            </h1>
            <span className="whitespace-nowrap text-[#849585] text-sm">
              Age: {profile.age}
            </span>
            <span className="whitespace-nowrap text-[#849585] text-sm">
              {profile.height}cm
            </span>
            <span className="whitespace-nowrap text-[#849585] text-sm">
              {footednessLabel(profile.left_foot, profile.right_foot)}
            </span>
          </div>

          <div className="mt-0.5 flex items-center gap-1 text-[#B9CBB9] text-sm">
            <span>{profile.club}</span>
            {profile.division && (
              <>
                <span className="text-[#849585]">·</span>
                <span
                  className="cursor-default underline decoration-dotted underline-offset-2"
                  title={`League Modifier: ${profile.league_multiplier.toFixed(2)}`}
                >
                  {profile.division}
                </span>
              </>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="rounded border border-[#242928] bg-[#282b29] px-2 py-0.5 font-bold text-[#B9CBB9] text-xs">
              {profile.positions}
            </span>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#849585]">CA:</span>
              <span className="font-medium text-[#E1E3E1]">
                {profile.current_ability ?? "—"}
                <span className="text-[#849585]">
                  /{profile.potential_ability ?? "—"}
                </span>
              </span>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="text-[#B9CBB9]">
              Value:{" "}
              <span className="font-medium text-[#E1E3E1]">
                {formatValue(profile.transfer_value)}
              </span>
            </span>
            {profile.wage != null && (
              <span className="text-[#B9CBB9]">
                Wage:{" "}
                <span className="font-medium text-[#E1E3E1]">
                  €{profile.wage.toLocaleString()}/w
                </span>
              </span>
            )}
            {profile.contract_expiry && (
              <span className="text-[#B9CBB9]">
                Contract:{" "}
                <span className="font-medium text-[#E1E3E1]">
                  {profile.contract_expiry}
                </span>
              </span>
            )}
            <span className="text-[#B9CBB9]">
              Apps:{" "}
              <span className="font-medium text-[#E1E3E1]">
                {formatApps(profile.appearances_start, profile.appearances_sub)}
              </span>
            </span>
            <span className="text-[#B9CBB9]">
              Mins:{" "}
              <span className="font-medium text-[#E1E3E1]">
                {profile.minutes.toLocaleString()}
              </span>
            </span>
            <span className="text-[#B9CBB9]">
              Avg:{" "}
              <span className="font-medium text-[#E1E3E1]">
                {profile.average_rating.toFixed(2)}
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
