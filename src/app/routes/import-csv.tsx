import { Upload } from "lucide-react";

export function ImportCsvPage() {
  return (
    <div className="flex h-full items-center justify-center p-8">
      <div className="w-full max-w-lg space-y-8">
        <div className="space-y-2">
          <h1 className="font-semibold text-[#E1E3E1] text-[32px] leading-[1.2] tracking-tight">
            Import Data
          </h1>
          <p className="text-[#B9CBB9] text-base leading-[1.5]">
            Upload your Football Manager CSV export to begin scouting.
          </p>
        </div>

        <div className="flex cursor-pointer flex-col items-center gap-4 rounded-lg border-2 border-[#3b4d3b] border-dashed bg-[#191c1b] p-12 transition-colors hover:border-[#00FF88]/50">
          <Upload className="h-8 w-8 text-[#B9CBB9]" />
          <div className="text-center">
            <p className="font-medium text-[#E1E3E1] text-sm">
              Drop your CSV file here
            </p>
            <p className="mt-1 text-[#00FF88] text-sm">or click to browse</p>
          </div>
        </div>

        <div className="space-y-2">
          <label
            className="font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest"
            htmlFor="in-game-date"
          >
            In-Game Date
          </label>
          <input
            className="w-full rounded-md border border-[#242928] bg-[#1A1F1E] px-4 py-3 text-[#E1E3E1] text-sm outline-none transition-colors placeholder:text-[#849585] focus:border-[#00FF88]/50"
            id="in-game-date"
            placeholder="e.g. June 2026"
            readOnly
            type="text"
          />
        </div>

        <button
          className="w-full rounded-md bg-[#00FF88] px-6 py-3 font-semibold text-black text-sm transition-opacity hover:opacity-90"
          type="button"
        >
          Import Data
        </button>
      </div>
    </div>
  );
}

export const Component = ImportCsvPage;
