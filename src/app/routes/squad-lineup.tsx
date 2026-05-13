import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  Sparkles,
  Target,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { getSquadConfig, optimizeLineup } from "@/lib/tauri";
import type { OptimizedLineup } from "@/lib/types";

export function SquadLineupPage() {
  const navigate = useNavigate();
  const [result, setResult] = useState<OptimizedLineup | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const runOptimizer = useCallback(async (tacticId: string) => {
    setLoading(true);
    setError("");
    try {
      const r = await optimizeLineup(tacticId);
      setResult(r);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    getSquadConfig()
      .then((config) => {
        if (!config.selected_tactic_id) {
          setError(
            "No tactic selected. Choose a tactic from the Squad hub first."
          );
          setLoading(false);
          return;
        }
        return runOptimizer(config.selected_tactic_id);
      })
      .catch((e) => {
        setError(String(e));
        setLoading(false);
      });
  }, [runOptimizer]);

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center gap-3">
        <button
          className="rounded-md p-1 text-[#849585] transition-colors hover:text-[#E1E3E1]"
          onClick={() => navigate("/squad")}
          type="button"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="font-semibold text-[#E1E3E1] text-[24px] leading-tight tracking-tight">
            Lineup Optimizer
          </h1>
          {result && (
            <p className="text-[#B9CBB9] text-sm">
              {result.tactic_name} · {result.assignments.length}{" "}
              {result.assignments.length === 1 ? "player" : "players"} assigned
            </p>
          )}
        </div>
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center gap-3 py-24">
          <Loader2 className="h-8 w-8 animate-spin text-[#00FF88]" />
          <p className="text-[#B9CBB9] text-sm">Optimizing lineup…</p>
        </div>
      )}

      {error && (
        <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-[#242928] bg-[#191c1b] p-12">
          <AlertCircle className="h-8 w-8 text-[#FF4D4D]" />
          <div className="text-center">
            <p className="font-semibold text-[#E1E3E1] text-lg">
              Could not optimize lineup
            </p>
            <p className="mt-1 text-[#B9CBB9] text-sm">{error}</p>
          </div>
        </div>
      )}

      {result &&
        result.assignments.length === 0 &&
        result.unassigned_nodes.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-[#242928] bg-[#191c1b] p-12">
            <Sparkles className="h-8 w-8 text-[#B9CBB9]" />
            <p className="text-[#B9CBB9] text-sm">
              No optimizable positions found. Assign archetypes to your tactic
              nodes first.
            </p>
          </div>
        )}

      {result && result.assignments.length > 0 && (
        <>
          <div className="mb-4 flex items-center gap-3 rounded-md border border-[#00FF88]/20 bg-[#00FF88]/5 p-4">
            <Target className="h-5 w-5 text-[#00FF88]" />
            <div>
              <span className="font-semibold text-[#E1E3E1]">
                Total Quality Score:{" "}
              </span>
              <span className="text-[#00FF88]">
                {result.total_score.toFixed(1)}
              </span>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-[#242928]">
            <table className="w-full">
              <thead>
                <tr className="border-[#242928] border-b bg-[#191c1b]">
                  <th className="px-4 py-3 text-left font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                    Position
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                    Player
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                    Club
                  </th>
                  <th className="px-4 py-3 text-right font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                    IP Score
                  </th>
                  <th className="px-4 py-3 text-right font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                    OOP Score
                  </th>
                  <th className="px-4 py-3 text-right font-semibold text-[#B9CBB9] text-xs uppercase tracking-wider">
                    Blended
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.assignments.map((a) => (
                  <tr
                    className="border-[#242928] border-b transition-colors hover:bg-[#191c1b]"
                    key={a.node_id}
                  >
                    <td className="px-4 py-3">
                      <span className="font-medium text-[#E1E3E1] text-sm">
                        {a.position_ip}
                      </span>
                      {a.position_ip !== a.position_op && (
                        <span className="ml-1 text-[#849585] text-xs">
                          / {a.position_op}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#E1E3E1] text-sm">
                      {a.player_name}
                    </td>
                    <td className="px-4 py-3 text-[#B9CBB9] text-sm">
                      {a.player_club}
                    </td>
                    <td className="px-4 py-3 text-right text-[#E1E3E1] text-sm tabular-nums">
                      {a.archetype_ip ? a.ip_quality.toFixed(1) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right text-[#E1E3E1] text-sm tabular-nums">
                      {a.archetype_op ? a.op_quality.toFixed(1) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-[#00FF88] text-sm tabular-nums">
                      {a.quality_score.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {result.unassigned_nodes.length > 0 && (
            <div className="mt-4 rounded-md border border-[#FF4D4D]/20 bg-[#FF4D4D]/5 p-4">
              <p className="font-medium text-[#FF4D4D] text-sm">
                {result.unassigned_nodes.length}{" "}
                {result.unassigned_nodes.length === 1
                  ? "position"
                  : "positions"}{" "}
                could not be filled
              </p>
              <p className="mt-1 text-[#B9CBB9] text-xs">
                These nodes lack assigned archetypes or have no eligible squad
                players.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export const Component = SquadLineupPage;
