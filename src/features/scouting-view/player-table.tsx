import { User } from "lucide-react";

function getMetricTier(
  value: number,
  high: number,
  mid: number
): "high" | "mid" | "low" {
  if (value > high) {
    return "high";
  }
  if (value > mid) {
    return "mid";
  }
  return "low";
}

function MetricBadge({ value }: { value: number }) {
  const status = getMetricTier(value, 0.8, 0.4);

  const styles = {
    high: "bg-[#00FF88]/10 text-[#00FF88]",
    mid: "bg-[#8E9593]/10 text-[#8E9593]",
    low: "bg-[#FF4D4D]/10 text-[#FF4D4D]",
  };

  return (
    <div
      className={`w-12 rounded py-1 text-center font-bold text-[12px] leading-none ${styles[status]}`}
    >
      {value.toFixed(2)}
    </div>
  );
}

function RatingBadge({ value }: { value: number }) {
  const status = getMetricTier(value, 7.0, 5.0);

  const styles = {
    high: "bg-[#00FF88]/10 text-[#00FF88]",
    mid: "bg-[#8E9593]/10 text-[#8E9593]",
    low: "bg-[#FF4D4D]/10 text-[#FF4D4D]",
  };

  return (
    <div
      className={`w-12 rounded py-1 text-center font-bold text-[12px] leading-none ${styles[status]}`}
    >
      {value.toFixed(1)}
    </div>
  );
}

const players = [
  {
    id: 1,
    name: "Erling Haaland",
    club: "Manchester City",
    age: 23,
    pos: "ST (C)",
    val: "£180M",
    xG: 0.98,
    xA: 0.15,
    xP: 1.13,
    rat: 8.4,
  },
  {
    id: 2,
    name: "Kylian Mbappé",
    club: "Paris SG",
    age: 25,
    pos: "AM (L), ST (C)",
    val: "£160M",
    xG: 0.85,
    xA: 0.32,
    xP: 1.17,
    rat: 8.3,
  },
  {
    id: 3,
    name: "Jude Bellingham",
    club: "R. Madrid",
    age: 20,
    pos: "M/AM (C)",
    val: "£130M",
    xG: 0.45,
    xA: 0.28,
    xP: 0.73,
    rat: 7.9,
  },
  {
    id: 4,
    name: "Richarlison",
    club: "Tottenham",
    age: 26,
    pos: "ST (C)",
    val: "£50M",
    xG: 0.25,
    xA: 0.05,
    xP: 0.3,
    rat: 6.8,
  },
];

export default function PlayerTable() {
  return (
    <div className="w-full overflow-hidden rounded-lg border border-[#242928] bg-[#111413]">
      <table className="w-full border-collapse text-left">
        <thead className="border-[#242928] border-b bg-[#111413]">
          <tr className="font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest">
            <th className="px-4 py-3 font-medium">Player</th>
            <th className="px-4 py-3 font-medium">Age</th>
            <th className="px-4 py-3 font-medium">Pos</th>
            <th className="px-4 py-3 text-center font-medium">Value</th>
            <th className="px-2 py-3 text-center font-medium">xG</th>
            <th className="px-2 py-3 text-center font-medium">xA</th>
            <th className="px-2 py-3 text-center font-medium">xP</th>
            <th className="px-2 py-3 text-center font-medium">Rat</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#242928]">
          {players.map((player) => (
            <tr
              className="transition-colors hover:bg-[#1A1F1E]"
              key={player.id}
            >
              <td className="px-4 py-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#282b29] text-[#B9CBB9]">
                    <User className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-medium text-[#E1E3E1] text-[13px] leading-none">
                      {player.name}
                    </div>
                    <div className="mt-1 text-[#B9CBB9] text-[11px] leading-none">
                      {player.club}
                    </div>
                  </div>
                </div>
              </td>
              <td className="px-4 py-2 font-medium text-[#B9CBB9] text-[13px] leading-none">
                {player.age}
              </td>
              <td className="px-4 py-2">
                <span className="rounded border border-[#242928] bg-[#282b29] px-2 py-0.5 font-bold text-[#B9CBB9] text-[11px] leading-none">
                  {player.pos}
                </span>
              </td>
              <td className="px-4 py-2 text-center font-medium text-[#B9CBB9] text-[13px] leading-none">
                {player.val}
              </td>
              <td className="px-2 py-2">
                <div className="flex justify-center">
                  <MetricBadge value={player.xG} />
                </div>
              </td>
              <td className="px-2 py-2">
                <div className="flex justify-center">
                  <MetricBadge value={player.xA} />
                </div>
              </td>
              <td className="px-2 py-2">
                <div className="flex justify-center">
                  <MetricBadge value={player.xP} />
                </div>
              </td>
              <td className="px-2 py-2">
                <div className="flex justify-center">
                  <RatingBadge value={player.rat} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
