import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  ArrowDown,
  ArrowUp,
  Columns2,
  FolderOpen,
  Save,
  Settings2,
} from "lucide-react";
import { useMemo, useRef } from "react";
import { useNavigate } from "react-router";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ScoreBadge } from "@/features/scouting-view/components/score-badge";
import { nationToFlagClass } from "@/lib/nations";
import type { PlayerRow } from "@/lib/types";
import { useScoutingStore } from "@/stores/scouting-store";
import { formatPositionsString } from "@/util";
import {
  formatApps,
  formatMetricValue,
  formatValue,
  getMetricTier,
} from "@/util/formatting";

const columnHelper = createColumnHelper<PlayerRow>();

const IDENTITY_COLUMNS = new Set([
  "player",
  "nation",
  "positions",
  "age",
  "transfer_value",
  "appearances",
  "quality_score",
  "value_score",
]);

const IDENTITY_WIDTHS: Record<string, number> = {
  player: 200,
  nation: 70,
  positions: 200,
  age: 50,
  transfer_value: 110,
  appearances: 80,
  quality_score: 80,
  value_score: 80,
};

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

export default function PlayerTable({
  data,
  displayColumns,
  onCustomizeView,
  onSaveView,
  onLoadView,
  onManageViews,
}: {
  data: PlayerRow[];
  displayColumns: string[];
  onCustomizeView?: () => void;
  onSaveView?: () => void;
  onLoadView?: () => void;
  onManageViews?: () => void;
}) {
  const navigate = useNavigate();

  const columns = useMemo(() => {
    const fixed = [
      columnHelper.accessor("name", {
        id: "player",
        header: "Player",
        size: IDENTITY_WIDTHS.player,
        minSize: IDENTITY_WIDTHS.player,
        cell: (ctx) => {
          const row = ctx.row.original;
          return (
            <div>
              <span className="font-medium text-[#E1E3E1] text-[13px] leading-none">
                {row.name}
              </span>
              <div className="mt-1 flex items-center gap-1 text-[#B9CBB9] text-[11px] leading-none">
                <span>{row.club}</span>
                {row.division && (
                  <>
                    <span>{" \u00B7 "}</span>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="cursor-default">{row.division}</span>
                      </TooltipTrigger>
                      <TooltipContent side="top">
                        League Modifier: {row.league_multiplier.toFixed(2)}
                      </TooltipContent>
                    </Tooltip>
                  </>
                )}
              </div>
            </div>
          );
        },
      }),
      columnHelper.display({
        id: "nation",
        header: "Nat",
        size: IDENTITY_WIDTHS.nation,
        minSize: IDENTITY_WIDTHS.nation,
        sortingFn: (rowA, rowB) =>
          rowA.original.nation.localeCompare(rowB.original.nation),
        cell: (ctx) => {
          const { nation } = ctx.row.original;
          const mainClass = nationToFlagClass(nation);
          if (!mainClass) {
            return <span className="text-[#B9CBB9] text-[13px]">{nation}</span>;
          }
          return (
            <span className="inline-flex items-center">
              <span className={mainClass} title={nation} />
            </span>
          );
        },
      }),
      columnHelper.accessor("positions", {
        header: "Positions",
        size: IDENTITY_WIDTHS.positions,
        minSize: IDENTITY_WIDTHS.positions,
        cell: (ctx) => {
          const pos = ctx.getValue<string>();
          return (
            <Tooltip delayDuration={700}>
              <TooltipTrigger asChild>
                <span className="rounded border border-[#242928] bg-[#282b29] px-2 py-0.5 font-bold text-[#B9CBB9] text-[11px] leading-none">
                  {formatPositionsString(pos)}
                </span>
              </TooltipTrigger>
              <TooltipContent side="top">
                {formatPositionsString(pos)}
              </TooltipContent>
            </Tooltip>
          );
        },
      }),
      columnHelper.accessor("age", {
        header: "Age",
        size: IDENTITY_WIDTHS.age,
        minSize: IDENTITY_WIDTHS.age,
        cell: (ctx) => (
          <span className="text-[#B9CBB9] text-[13px]">{ctx.getValue()}</span>
        ),
      }),
      columnHelper.accessor("transfer_value", {
        header: "Value",
        size: IDENTITY_WIDTHS.transfer_value,
        minSize: IDENTITY_WIDTHS.transfer_value,
        cell: (ctx) => (
          <span className="text-[#B9CBB9] text-[13px]">
            {formatValue(ctx.getValue())}
          </span>
        ),
      }),
      columnHelper.display({
        id: "appearances",
        header: "Apps",
        size: IDENTITY_WIDTHS.appearances,
        minSize: IDENTITY_WIDTHS.appearances,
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
        size: IDENTITY_WIDTHS.quality_score,
        minSize: IDENTITY_WIDTHS.quality_score,
        cell: (ctx) => <ScoreBadge value={ctx.getValue()} />,
      }),
      columnHelper.accessor("value_score", {
        header: "Value",
        size: IDENTITY_WIDTHS.value_score,
        minSize: IDENTITY_WIDTHS.value_score,
        cell: (ctx) => <ScoreBadge value={ctx.getValue()} />,
      }),
    ];

    const metricColumns = displayColumns.map((name) => {
      const pctField = `${name}_pct`;
      return columnHelper.accessor(name, {
        id: name,
        header: name.replace(/_/g, " "),
        size: 90,
        cell: (ctx) => {
          const rawVal = ctx.getValue();
          if (typeof rawVal !== "number") {
            return <span className="text-[#B9CBB9] text-[13px]">—</span>;
          }
          const row = ctx.row.original;
          const pctVal = row[pctField] as number | undefined;
          return (
            <MetricCell metricName={name} pctValue={pctVal} rawValue={rawVal} />
          );
        },
      });
    });

    return [...fixed, ...metricColumns];
  }, [displayColumns]);

  const sorting = useScoutingStore((s) => s.sorting);
  const setSorting = useScoutingStore((s) => s.setSorting);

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

  const hasContextMenu = !!(
    onCustomizeView ||
    onSaveView ||
    onLoadView ||
    onManageViews
  );

  const theadContent = (
    <thead className="sticky top-0 z-10 border-[#242928] border-b bg-[#111413]">
      {table.getHeaderGroups().map((hg) => (
        <tr
          className="font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest"
          key={hg.id}
        >
          {hg.headers.map((h) => (
            <th
              className={`cursor-pointer select-none px-3 py-3 font-medium ${
                IDENTITY_COLUMNS.has(h.column.id) ? "" : "text-center"
              }`}
              key={h.id}
              onClick={h.column.getToggleSortingHandler()}
              style={
                IDENTITY_COLUMNS.has(h.column.id)
                  ? { width: h.getSize() }
                  : undefined
              }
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
  );

  return (
    <div
      className="h-full w-full overflow-auto rounded-lg border border-[#242928] bg-[#111413]"
      ref={containerRef}
    >
      <table className="w-full table-fixed border-collapse text-left">
        {hasContextMenu ? (
          <ContextMenu>
            <ContextMenuTrigger asChild>{theadContent}</ContextMenuTrigger>
            <ContextMenuContent className="min-w-[200px]">
              <ContextMenuItem onSelect={onCustomizeView}>
                <Columns2 className="size-4" />
                Customize View
              </ContextMenuItem>
              <ContextMenuItem onSelect={onSaveView}>
                <Save className="size-4" />
                Save Custom View
              </ContextMenuItem>
              <ContextMenuItem onSelect={onLoadView}>
                <FolderOpen className="size-4" />
                Load Custom View
              </ContextMenuItem>
              <ContextMenuSeparator />
              <ContextMenuItem onSelect={onManageViews}>
                <Settings2 className="size-4" />
                Manage Custom Views
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        ) : (
          theadContent
        )}
        <tbody>
          {paddingTop > 0 && (
            <tr>
              <td style={{ height: paddingTop }} />
            </tr>
          )}
          {virtualRows.map((vr) => {
            const row = rows[vr.index];
            return (
              <tr
                className="cursor-pointer transition-colors hover:bg-[#1A1F1E]"
                key={row.id}
                onClick={() => navigate(`/player/${row.original.uid}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    navigate(`/player/${row.original.uid}`);
                  }
                }}
                tabIndex={0}
              >
                {row.getVisibleCells().map((cell) => (
                  <td
                    className={
                      IDENTITY_COLUMNS.has(cell.column.id)
                        ? "overflow-hidden text-ellipsis whitespace-nowrap px-3 py-2"
                        : "overflow-hidden text-ellipsis whitespace-nowrap px-3 py-2 text-center"
                    }
                    key={cell.id}
                    style={
                      IDENTITY_COLUMNS.has(cell.column.id)
                        ? { width: cell.column.getSize() }
                        : undefined
                    }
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
