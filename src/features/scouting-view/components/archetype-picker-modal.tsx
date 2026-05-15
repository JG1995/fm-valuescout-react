import { X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ArchetypeOption } from "@/features/scouting-view/types";
import type { Archetype } from "@/lib/types";
import { PositionPitch } from "./position-pitch";

interface ArchetypePickerModalProps {
  archetypes: Archetype[];
  comparisonPool: "position" | "all";
  onClose: () => void;
  onConfirm: (data: {
    selectedPositions: string[];
    selectedIP: ArchetypeOption | null;
    selectedOP: ArchetypeOption | null;
    weight: number;
    comparisonPool: "position" | "all";
  }) => void;
  open: boolean;
  selectedIP: ArchetypeOption | null;
  selectedOP: ArchetypeOption | null;
  selectedPositions: string[];
  weight: number;
}

function archetypeToOption(a: Archetype): ArchetypeOption {
  return {
    name: a.name,
    phase: a.phase,
    positions: a.positions,
    metrics: a.metrics,
    label: a.name,
  };
}

function StepIndicator({ step }: { step: 1 | 2 }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex items-center gap-1.5">
        <span
          className={`h-2 w-2 rounded-full ${
            step === 1 ? "bg-[#00FF88]" : "bg-[#00FF88]/40"
          }`}
        />
        <span
          className={`font-bold text-[11px] uppercase tracking-widest ${
            step === 1 ? "text-[#00FF88]" : "text-[#849585]"
          }`}
        >
          IP
        </span>
      </span>
      <span className="text-[#242928]">/</span>
      <span className="flex items-center gap-1.5">
        <span
          className={`h-2 w-2 rounded-full ${
            step === 2 ? "bg-[#00FF88]" : "bg-[#00FF88]/40"
          }`}
        />
        <span
          className={`font-bold text-[11px] uppercase tracking-widest ${
            step === 2 ? "text-[#00FF88]" : "text-[#849585]"
          }`}
        >
          OOP
        </span>
      </span>
    </div>
  );
}

function ArchetypeList({
  activePhase,
  currentSelection,
  filteredArchetypes,
  localPositions,
  onSelect,
}: {
  activePhase: string;
  currentSelection: ArchetypeOption | null;
  filteredArchetypes: Archetype[];
  localPositions: string[];
  onSelect: (option: ArchetypeOption | null) => void;
}) {
  if (localPositions.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-center text-[#849585] text-[13px]">
          Select at least one position on the pitch to see available archetypes.
        </p>
      </div>
    );
  }

  if (filteredArchetypes.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-center text-[#849585] text-[13px]">
          No archetypes available for the selected position
          {localPositions.length > 1 ? "s" : ""}.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label
        className={`flex cursor-pointer items-center gap-3 rounded p-3 transition-colors ${
          currentSelection === null
            ? "border border-[#00FF88]/50 bg-[#1A1F1E]"
            : "border border-[#242928] bg-transparent hover:bg-[#1A1F1E]"
        }`}
      >
        <input
          checked={currentSelection === null}
          className="accent-[#00FF88]"
          name={`archetype-modal-${activePhase}`}
          onChange={() => onSelect(null)}
          type="radio"
        />
        <span className="text-[#849585] text-[13px]">No Archetype</span>
      </label>

      {filteredArchetypes.map((arch) => {
        const option = archetypeToOption(arch);
        const isSelected =
          currentSelection?.name === arch.name &&
          currentSelection?.phase === arch.phase;
        return (
          <label
            className={`flex cursor-pointer items-center gap-3 rounded p-3 transition-colors ${
              isSelected
                ? "border border-[#00FF88]/50 bg-[#1A1F1E]"
                : "border border-[#242928] bg-transparent hover:bg-[#1A1F1E]"
            }`}
            key={`${arch.name}-${arch.phase}`}
          >
            <input
              checked={isSelected}
              className="accent-[#00FF88]"
              name={`archetype-modal-${activePhase}`}
              onChange={() => onSelect(option)}
              type="radio"
            />
            <div className="flex flex-col">
              <span
                className={`font-medium text-[13px] ${
                  isSelected ? "text-[#E1E3E1]" : "text-[#849585]"
                }`}
              >
                {arch.name}
              </span>
              <span className="text-[#849585]/70 text-[11px]">
                {arch.metrics.length} metrics
              </span>
            </div>
          </label>
        );
      })}
    </div>
  );
}

function ComparisonPoolToggle({
  value,
  onChange,
}: {
  value: "position" | "all";
  onChange: (v: "position" | "all") => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest">
        Compare vs
      </span>
      <button
        aria-checked={value === "position"}
        className="relative h-7 w-44 rounded-full bg-[#1A1F1E] ring-1 ring-[#242928]"
        onClick={() => onChange(value === "position" ? "all" : "position")}
        role="switch"
        type="button"
      >
        <span
          className={`absolute top-1 h-5 w-20 rounded-full bg-[#00FF88] transition-all duration-200 ${
            value === "position" ? "left-1" : "left-[calc(100%-84px)]"
          }`}
        />
        <span className="absolute inset-0 flex items-center justify-between px-3 font-semibold text-[11px] uppercase tracking-wide">
          <span
            className={value === "position" ? "text-black" : "text-[#849585]"}
          >
            Position
          </span>
          <span className={value === "all" ? "text-black" : "text-[#849585]"}>
            All
          </span>
        </span>
      </button>
    </div>
  );
}

export function ArchetypePickerModal({
  archetypes,
  comparisonPool: initialPool,
  open,
  selectedIP: storeIP,
  selectedOP: storeOP,
  selectedPositions: storePositions,
  weight: initialWeight,
  onClose,
  onConfirm,
}: ArchetypePickerModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [localPositions, setLocalPositions] = useState<string[]>([]);
  const [localIP, setLocalIP] = useState<ArchetypeOption | null>(null);
  const [localOOP, setLocalOOP] = useState<ArchetypeOption | null>(null);
  const [localWeight, setLocalWeight] = useState(50);
  const [localPool, setLocalPool] = useState<"position" | "all">("position");

  useEffect(() => {
    if (open) {
      setLocalPositions(storePositions);
      setLocalIP(storeIP);
      setLocalOOP(storeOP);
      setLocalWeight(initialWeight);
      setLocalPool(initialPool);
      setStep(1);
    }
  }, [open, storePositions, storeIP, storeOP, initialWeight, initialPool]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const activePhase = step === 1 ? "In-Possession" : "Out-of-Possession";

  const filteredArchetypes = useMemo(() => {
    return archetypes.filter((a) => {
      if (a.phase !== activePhase) {
        return false;
      }
      if (localPositions.length === 0) {
        return false;
      }
      return localPositions.every((p) => a.positions.includes(p));
    });
  }, [archetypes, activePhase, localPositions]);

  const currentSelection = step === 1 ? localIP : localOOP;
  const setCurrentSelection = step === 1 ? setLocalIP : setLocalOOP;

  const handleTogglePosition = useCallback((pos: string) => {
    setLocalPositions((prev) =>
      prev.includes(pos) ? prev.filter((p) => p !== pos) : [...prev, pos]
    );
  }, []);

  const handleNext = useCallback(() => {
    if (localPositions.length === 0) {
      return;
    }
    setStep(2);
  }, [localPositions]);

  const handleBack = useCallback(() => {
    setStep(1);
  }, []);

  const handleDone = useCallback(() => {
    onConfirm({
      selectedPositions: localPositions,
      selectedIP: localIP,
      selectedOP: localOOP,
      weight: localWeight,
      comparisonPool: localPool,
    });
  }, [onConfirm, localPositions, localIP, localOOP, localWeight, localPool]);

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.target === e.currentTarget) {
        onClose();
      }
    },
    [onClose]
  );

  const stepTitle =
    step === 1
      ? "Select In-Possession Archetype"
      : "Select Out-of-Possession Archetype";

  const canProceed = localPositions.length > 0;

  if (!open) {
    return null;
  }

  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: backdrop layer
    // biome-ignore lint/a11y/useKeyWithClickEvents: backdrop handles Escape via keydown listener
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={handleBackdropClick}
      role="dialog"
    >
      <div className="relative flex max-h-[85vh] w-full max-w-5xl flex-col rounded-lg border border-[#242928] bg-[#0B0E0D] shadow-2xl">
        <div className="flex items-center justify-between border-[#242928] border-b px-6 py-4">
          <div>
            <StepIndicator step={step} />
            <h2 className="mt-1 font-semibold text-[#E1E3E1] text-[18px] leading-tight tracking-tight">
              {stepTitle}
            </h2>
          </div>
          <button
            className="rounded-md p-1 text-[#849585] transition-colors hover:text-[#E1E3E1]"
            onClick={onClose}
            type="button"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 gap-4 overflow-hidden p-6">
          <div className="flex flex-col" style={{ width: "40%" }}>
            <PositionPitch
              onTogglePosition={handleTogglePosition}
              selectedPositions={localPositions}
            />
          </div>

          <div
            className="flex flex-col overflow-hidden rounded-lg border border-[#242928] bg-[#111413]"
            style={{ width: "60%" }}
          >
            <div className="border-[#242928] border-b bg-[#1A1F1E] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#00FF88] text-[10px] uppercase tracking-widest">
                  {step === 1 ? "In-Possession" : "Out-of-Possession"}
                </span>
                {localPositions.length > 0 && (
                  <span className="text-[#849585] text-[10px]">
                    — {localPositions.join(", ")}
                  </span>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              <ArchetypeList
                activePhase={activePhase}
                currentSelection={currentSelection}
                filteredArchetypes={filteredArchetypes}
                localPositions={localPositions}
                onSelect={setCurrentSelection}
              />
            </div>
          </div>
        </div>

        <div className="border-[#242928] border-t px-6 py-4">
          <div className="mb-4 flex items-center gap-6">
            <div className="flex flex-col gap-1">
              <span className="block pb-1 font-bold text-[#849585] text-[11px] uppercase leading-none tracking-widest">
                Weight
              </span>
              <div className="flex h-7 w-44 items-center gap-2">
                <span className="shrink-0 text-[#849585] text-[10px] uppercase leading-none tracking-wider">
                  IP
                </span>
                <input
                  className="h-1 w-full cursor-pointer appearance-none rounded-full bg-[#242928] accent-[#00FF88]"
                  max="100"
                  min="0"
                  onChange={(e) => setLocalWeight(Number(e.target.value))}
                  type="range"
                  value={localWeight}
                />
                <span className="shrink-0 text-[#849585] text-[10px] uppercase leading-none tracking-wider">
                  OP
                </span>
              </div>
            </div>

            <ComparisonPoolToggle onChange={setLocalPool} value={localPool} />
          </div>

          <div className="flex items-center justify-end gap-3">
            {step === 1 && (
              <>
                <button
                  className="rounded-md border border-[#242928] px-4 py-2 font-bold text-[#849585] text-xs uppercase tracking-widest transition-colors hover:text-[#E1E3E1]"
                  onClick={onClose}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className={`rounded-md px-4 py-2 font-bold text-xs uppercase tracking-widest transition-opacity ${
                    canProceed
                      ? "bg-[#00FF88] text-black hover:opacity-90"
                      : "cursor-not-allowed bg-[#00FF88]/40 text-black/50"
                  }`}
                  disabled={!canProceed}
                  onClick={handleNext}
                  type="button"
                >
                  Next
                </button>
              </>
            )}
            {step === 2 && (
              <>
                <button
                  className="rounded-md border border-[#242928] px-4 py-2 font-bold text-[#849585] text-xs uppercase tracking-widest transition-colors hover:text-[#E1E3E1]"
                  onClick={handleBack}
                  type="button"
                >
                  Back
                </button>
                <button
                  className="rounded-md bg-[#00FF88] px-4 py-2 font-bold text-black text-xs uppercase tracking-widest transition-opacity hover:opacity-90"
                  onClick={handleDone}
                  type="button"
                >
                  Done
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
