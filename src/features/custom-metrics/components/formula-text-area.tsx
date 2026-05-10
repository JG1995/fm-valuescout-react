import { useRef, useState } from "react";
import { MetricAutocomplete } from "./metric-autocomplete";

export interface FormulaTextAreaProps {
  availableMetrics: string[];
  disabled?: boolean;
  error: string | null;
  id?: string;
  onChange: (value: string) => void;
  value: string;
}

export function FormulaTextArea({
  value,
  onChange,
  availableMetrics,
  error,
  disabled,
  id,
}: FormulaTextAreaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const [partialMetric, setPartialMetric] = useState("");
  const [atSignPos, setAtSignPos] = useState(-1);
  const [cursorPos, setCursorPos] = useState(0);

  function detectAtContext(text: string, pos: number) {
    const before = text.slice(0, pos);
    const lastAt = before.lastIndexOf("@");
    if (lastAt === -1) {
      return { inside: false, partial: "", start: -1 };
    }
    const partial = text.slice(lastAt + 1, pos);
    if (partial.includes(" ") || partial.includes("\n")) {
      return { inside: false, partial: "", start: -1 };
    }
    return { inside: true, partial, start: lastAt };
  }

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const newText = e.target.value;
    const pos = e.target.selectionStart;
    setCursorPos(pos);
    onChange(newText);

    const ctx = detectAtContext(newText, pos);
    if (ctx.inside) {
      setPartialMetric(ctx.partial);
      setAtSignPos(ctx.start);
      setShowAutocomplete(true);
    } else {
      setShowAutocomplete(false);
    }
  }

  function handleSelectMetric(metricName: string) {
    if (atSignPos < 0) {
      return;
    }

    const before = value.slice(0, atSignPos);
    const after = value.slice(cursorPos);
    const newText = `${before}@${metricName} ${after}`;
    const newCursorPos = before.length + metricName.length + 2;

    onChange(newText);
    setShowAutocomplete(false);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
      }
    });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Tab") {
      e.preventDefault();
      insertAtCursor("  ");
    }
  }

  function insertAtCursor(text: string) {
    const textarea = textareaRef.current;
    if (!textarea) {
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const newText = value.slice(0, start) + text + value.slice(end);
    const newPos = start + text.length;

    onChange(newText);
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(newPos, newPos);
    });
  }

  function handleClick() {
    if (textareaRef.current) {
      setCursorPos(textareaRef.current.selectionStart);
    }
  }

  return (
    <div className="relative space-y-2">
      <textarea
        className="min-h-[120px] w-full resize-y rounded-md border border-[#242928] bg-[#1A1F1E] px-4 py-3 font-mono text-[#E1E3E1] text-sm leading-relaxed outline-none transition-colors placeholder:text-[#849585] focus:border-[#00FF88]/50"
        disabled={disabled}
        id={id}
        onChange={handleChange}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        placeholder="@goals_per_90 * 2 + @assists_per_90"
        ref={textareaRef}
        rows={6}
        spellCheck={false}
        value={value}
      />
      {showAutocomplete && (
        <div className="absolute top-full left-0 z-50 mt-1">
          <MetricAutocomplete
            metrics={availableMetrics}
            onSelect={handleSelectMetric}
            partial={partialMetric}
          />
        </div>
      )}
      {error && (
        <div className="rounded border border-[#FF4D4D]/30 bg-[#FF4D4D]/10 px-4 py-2.5 text-[#FF4D4D] text-sm">
          {error}
        </div>
      )}
    </div>
  );
}
