import { Columns2 } from "lucide-react";
import { useState } from "react";
import { MetricPickerModal } from "@/features/archetype-editor/components/metric-picker-modal";

export interface ColumnPickerProps {
  allMetrics: string[];
  disabled?: boolean;
  onChange: (columns: string[]) => void;
  selectedColumns: string[];
}

export function ColumnPicker({
  allMetrics,
  selectedColumns,
  onChange,
  disabled = false,
}: ColumnPickerProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="flex flex-col gap-1">
        <span className="font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest">
          Columns
        </span>
        <button
          className="flex h-7 items-center gap-1.5 rounded-md border border-[#242928] bg-[#1A1F1E] px-3 text-[#E1E3E1] text-sm transition-colors hover:border-[#00FF88]/30 disabled:opacity-40"
          disabled={disabled}
          onClick={() => setOpen(true)}
          type="button"
        >
          <Columns2 className="size-3.5 text-[#849585]" />
          <span>{selectedColumns.length}</span>
        </button>
      </div>

      <MetricPickerModal
        allMetrics={allMetrics}
        onAdd={onChange}
        onClose={() => setOpen(false)}
        open={open}
        selectedMetrics={selectedColumns}
        showSelected
      />
    </>
  );
}
