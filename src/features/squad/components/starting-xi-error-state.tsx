import { AlertCircle, ArrowLeft } from "lucide-react";

interface StartingXiErrorStateProps {
  error: string;
  onNavigateBack: () => void;
}

export function StartingXiErrorState({
  error,
  onNavigateBack,
}: StartingXiErrorStateProps) {
  return (
    <div className="p-6">
      <div className="mb-6 flex items-center gap-3">
        <button
          className="rounded-md p-1 text-[#849585] transition-colors hover:text-[#E1E3E1]"
          onClick={onNavigateBack}
          type="button"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="font-semibold text-[#E1E3E1] text-[24px] leading-tight tracking-tight">
          Set Starting XI
        </h1>
      </div>
      <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-[#242928] bg-[#191c1b] p-12">
        <AlertCircle className="h-8 w-8 text-[#FF4D4D]" />
        <p className="text-[#B9CBB9] text-sm">{error}</p>
      </div>
    </div>
  );
}
