import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { nationToFlagClass } from "@/lib/nations";
import type { PlayerRow } from "@/lib/types";

const columnHelper = createColumnHelper<PlayerRow>();

const LEFT_ALIGNED = new Set([
  "player",
  "nation",
  "positions",
  "age",
  "transfer_value",
  "appearances",
]);

function getMetricTier(value: number): "high" | "mid" | "low" | "elite" {
  if (value >= 90) {
    return "elite";
  }
  if (value >= 75) {
    return "high";
  }
  if (value >= 50) {
    return "mid";
  }
  return "low";
}

export function ScoreBadge({ value }: { value: number }) {
  const tier = getMetricTier(value);
  const styles: Record<string, string> = {
    elite: "bg-[#FFD700]/10 text-[#FFD700]",
    high: "bg-[#00FF88]/10 text-[#00FF88]",
    mid: "bg-[#8E9593]/10 text-[#8E9593]",
    low: "bg-[#FF4D4D]/10 text-[#FF4D4D]",
  };
  return (
    <div
      className={`inline-block min-w-[3rem] rounded px-2 py-1 text-center font-bold text-[12px] leading-none ${styles[tier]}`}
    >
      {value.toFixed(1)}
    </div>
  );
}

function formatMetricValue(value: number, metricName: string): string {
  if (metricName.endsWith("_ratio")) {
    return `${(value * 100).toFixed(1)}%`;
  }
  if (metricName.endsWith("_percentage")) {
    return `${value.toFixed(1)}%`;
  }
  if (metricName === "average_rating") {
    return value.toFixed(2);
  }
  if (metricName.includes("distance_covered")) {
    return `${value.toFixed(2)} km`;
  }
  if (metricName.includes("_per_90") || metricName.endsWith("_per_shot")) {
    return value.toFixed(2);
  }
  if (Math.abs(value - Math.round(value)) < 1e-6) {
    return Math.round(value).toString();
  }
  return value.toFixed(2);
}

function MetricCell({
  rawValue,
  pctValue,
  metricName,
}: {
  rawValue: number;
  pctValue?: number;
  metricName: string;
}) {
  const tier = getMetricTier(pctValue ?? 0);
  const styles: Record<string, string> = {
    elite: "bg-[#FFD700]/10 text-[#FFD700]",
    high: "bg-[#00FF88]/10 text-[#00FF88]",
    mid: "bg-[#8E9593]/10 text-[#8E9593]",
    low: "bg-[#FF4D4D]/10 text-[#FF4D4D]",
  };
  return (
    <div
      className={`inline-block min-w-[3rem] rounded px-2 py-1 text-center font-bold text-[12px] leading-none ${styles[tier]}`}
    >
      {formatMetricValue(rawValue, metricName)}
    </div>
  );
}

function formatValue(val: PlayerRow["transfer_value"]): string {
  if (val == null || val === 0) {
    return "N/A";
  }
  if (val === 9_007_199_254_740_991 || val === 9_007_199_254_740_991n) {
    return "Not for Sale";
  }
  return `€${val.toLocaleString()}`;
}

function formatApps(start: number, sub: number): string {
  return `${start} (${sub})`;
}

export default function PlayerTable({
  data,
  inPossession,
  outPossession,
}: {
  data: PlayerRow[];
  inPossession?: { metrics: { metric_name: string; weight: number }[] };
  outPossession?: { metrics: { metric_name: string; weight: number }[] };
}) {
  const columns = useMemo(() => {
    const fixed = [
      columnHelper.accessor("name", {
        id: "player",
        header: "Player",
        size: 200,
        cell: (ctx) => {
          const row = ctx.row.original;
          return (
            <div>
              <div className="font-medium text-[#E1E3E1] text-[13px] leading-none">
                {row.name}
              </div>
              <div className="mt-1 text-[#B9CBB9] text-[11px] leading-none">
                {row.club}
              </div>
            </div>
          );
        },
      }),
      columnHelper.display({
        id: "nation",
        header: "Nat",
        size: 70,
        sortingFn: (rowA, rowB) =>
          rowA.original.nation.localeCompare(rowB.original.nation),
        cell: (ctx) => {
          const { nation, second_nation } = ctx.row.original;
          const mainClass = nationToFlagClass(nation);
          const secondClass = second_nation
            ? nationToFlagClass(second_nation)
            : null;
          if (!mainClass) {
            return <span className="text-[#B9CBB9] text-[13px]">{nation}</span>;
          }
          return (
            <span className="inline-flex items-center gap-1">
              <span className={mainClass} />
              {secondClass && (
                <span
                  className={secondClass}
                  style={{ opacity: 0.7, transform: "scale(0.85)" }}
                />
              )}
            </span>
          );
        },
      }),
      columnHelper.accessor("positions", {
        header: "Positions",
        size: 120,
        cell: (ctx) => (
          <span className="rounded border border-[#242928] bg-[#282b29] px-2 py-0.5 font-bold text-[#B9CBB9] text-[11px] leading-none">
            {ctx.getValue()}
          </span>
        ),
      }),
      columnHelper.accessor("age", {
        header: "Age",
        size: 50,
        cell: (ctx) => (
          <span className="text-[#B9CBB9] text-[13px]">{ctx.getValue()}</span>
        ),
      }),
      columnHelper.accessor("transfer_value", {
        header: "Value",
        size: 100,
        cell: (ctx) => (
          <span className="text-[#B9CBB9] text-[13px]">
            {formatValue(ctx.getValue())}
          </span>
        ),
      }),
      columnHelper.display({
        id: "appearances",
        header: "Apps",
        size: 70,
        sortingFn: (rowA, rowB) =>
          rowA.original.appearances_start +
          rowA.original.appearances_sub -
          (rowB.original.appearances_start + rowB.original.appearances_sub),
        cell: (ctx) => {
          const row = ctx.row.original;
          return (
            <span className="text-[#B9CBB9] text-[13px]">
              {formatApps(row.appearances_start, row.appearances_sub)}
            </span>
          );
        },
      }),
      columnHelper.accessor("quality_score", {
        header: "Quality",
        size: 80,
        cell: (ctx) => <ScoreBadge value={ctx.getValue()} />,
      }),
      columnHelper.accessor("value_score", {
        header: "Value",
        size: 80,
        cell: (ctx) => <ScoreBadge value={ctx.getValue()} />,
      }),
    ];

    function buildMetricColumns(
      prefix: string,
      metrics: { metric_name: string; weight: number }[]
    ) {
      return metrics.map((m) => {
        const accessor = `${prefix}${m.metric_name}`;
        const pctField = `${accessor}_pct`;
        return columnHelper.accessor(accessor, {
          id: accessor,
          header: m.metric_name.replace(/_/g, " "),
          size: 90,
          cell: (ctx) => {
            const rawVal = ctx.getValue();
            if (typeof rawVal !== "number") {
              return <span className="text-[#B9CBB9] text-[13px]">—</span>;
            }
            const row = ctx.row.original;
            const pctVal = row[pctField] as number | undefined;
            return (
              <MetricCell
                metricName={m.metric_name}
                pctValue={pctVal}
                rawValue={rawVal}
              />
            );
          },
        });
      });
    }

    const ipMetrics = inPossession?.metrics ?? [];
    const opMetrics = outPossession?.metrics ?? [];

    const ipColumns = buildMetricColumns("ip_", ipMetrics);
    const opColumns = buildMetricColumns("op_", opMetrics);

    const divider = columnHelper.display({
      id: "__phase_divider__",
      header: "",
      size: 2,
      cell: () => null,
    });

    const dynamic =
      ipColumns.length > 0 && opColumns.length > 0
        ? [...ipColumns, divider, ...opColumns]
        : [...ipColumns, ...opColumns];

    return [...fixed, ...dynamic];
  }, [inPossession, outPossession]);

  const [sorting, setSorting] = useState<SortingState>([
    { id: "quality_score", desc: true },
  ]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset sorting when new data arrives
  useEffect(() => {
    setSorting([{ id: "quality_score", desc: true }]);
  }, [data]);

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onSortingChange: setSorting,
    state: { sorting },
    enableMultiSort: false,
  });

  const rows = table.getRowModel().rows;

  const containerRef = useRef<HTMLDivElement>(null);

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => containerRef.current,
    estimateSize: () => 48,
    overscan: 10,
  });

  const virtualRows = rowVirtualizer.getVirtualItems();
  const totalSize = rowVirtualizer.getTotalSize();
  const paddingTop = virtualRows.length > 0 ? (virtualRows[0]?.start ?? 0) : 0;
  const paddingBottom =
    virtualRows.length > 0 ? totalSize - (virtualRows.at(-1)?.end ?? 0) : 0;

  return (
    <div
      className="h-full w-full overflow-auto rounded-lg border border-[#242928] bg-[#111413]"
      ref={containerRef}
    >
      <table className="w-full table-fixed border-collapse text-left">
        <thead className="sticky top-0 z-10 border-[#242928] border-b bg-[#111413]">
          {table.getHeaderGroups().map((hg) => (
            <tr
              className="font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest"
              key={hg.id}
            >
              {hg.headers.map((h) => (
                <th
                  className={
                    h.column.id === "__phase_divider__"
                      ? "w-[2px] min-w-[2px] p-0"
                      : `cursor-pointer select-none px-3 py-3 font-medium ${LEFT_ALIGNED.has(h.column.id) ? "" : "text-center"}`
                  }
                  key={h.id}
                  onClick={h.column.getToggleSortingHandler()}
                  style={{ width: h.getSize() }}
                >
                  <span className="inline-flex items-center gap-1">
                    {flexRender(h.column.columnDef.header, h.getContext())}
                    {h.column.getIsSorted() === "asc" && (
                      <ArrowUp className="h-3 w-3 text-[#00FF88]" />
                    )}
                    {h.column.getIsSorted() === "desc" && (
                      <ArrowDown className="h-3 w-3 text-[#00FF88]" />
                    )}
                  </span>
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {paddingTop > 0 && (
            <tr>
              <td style={{ height: paddingTop }} />
            </tr>
          )}
          {virtualRows.map((vr) => {
            const row = rows[vr.index];
            return (
              <tr className="transition-colors hover:bg-[#1A1F1E]" key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td
                    className={
                      cell.column.id === "__phase_divider__"
                        ? "w-[2px] min-w-[2px] bg-[#242928] p-0"
                        : `overflow-hidden text-ellipsis whitespace-nowrap px-3 py-2 ${LEFT_ALIGNED.has(cell.column.id) ? "" : "text-center"}`
                    }
                    key={cell.id}
                    style={{ width: cell.column.getSize() }}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            );
          })}
          {paddingBottom > 0 && (
            <tr>
              <td style={{ height: paddingBottom }} />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
