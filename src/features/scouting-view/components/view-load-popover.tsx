import { Check } from "lucide-react";
import type { ScoutingView } from "@/features/scouting-view/types/views";
import { useScoutingStore } from "@/stores/scouting-store";

interface ViewLoadPopoverProps {
  onLoadView: (view: ScoutingView) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function ViewLoadPopover({
  open,
  onOpenChange,
  onLoadView,
}: ViewLoadPopoverProps) {
  const views = useScoutingStore((s) => s.views);
  const activeViewId = useScoutingStore((s) => s.activeViewId);

  if (!open) {
    return null;
  }

  function handleLoad(view: ScoutingView) {
    onLoadView(view);
    onOpenChange(false);
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: backdrop layer
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: backdrop layer
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onOpenChange(false);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          onOpenChange(false);
        }
      }}
    >
      <div className="max-h-80 w-72 overflow-hidden rounded-md border border-[#242928] bg-[#1A1F1E] shadow-lg">
        <div className="border-[#242928] border-b px-3 py-2">
          <h3 className="font-bold text-[#E1E3E1] text-sm uppercase tracking-widest">
            Load View
          </h3>
        </div>
        <div className="max-h-64 overflow-y-auto py-1">
          {views.length === 0 ? (
            <p className="px-3 py-4 text-center text-[#849585] text-xs">
              No saved views yet
            </p>
          ) : (
            views.map((view) => {
              const isActive = view.id === activeViewId;
              return (
                <button
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-[#00FF88]/5 ${
                    isActive ? "text-[#E1E3E1]" : "text-[#849585]"
                  }`}
                  key={view.id}
                  onClick={() => handleLoad(view)}
                  type="button"
                >
                  {isActive ? (
                    <Check className="size-3.5 shrink-0 text-[#00FF88]" />
                  ) : (
                    <span className="size-3.5 shrink-0" />
                  )}
                  <span className="flex-1 truncate">{view.name}</span>
                  <span className="text-[#849585]/60 text-xs">
                    {view.displayColumns?.length ?? 0} cols
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
