import { useCallback, useRef, useState } from "react";

interface UseNodeDragOptions {
  nodeId: string;
  onPositionChange: (nodeId: string, x: number, y: number) => void;
  pitchElementRef: React.RefObject<HTMLElement | null>;
}

export function useNodeDrag({
  nodeId,
  pitchElementRef,
  onPositionChange,
}: UseNodeDragOptions) {
  const [isDragging, setIsDragging] = useState(false);
  const rafRef = useRef<number | null>(null);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.stopPropagation();
      e.preventDefault();
      const el = e.currentTarget as HTMLElement;
      el.setPointerCapture(e.pointerId);
      setIsDragging(true);

      const onMove = (moveEvent: PointerEvent) => {
        if (rafRef.current !== null) {
          return;
        }
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null;
          const pitch = pitchElementRef.current;
          if (!pitch) {
            return;
          }

          const rect = pitch.getBoundingClientRect();
          const x = ((moveEvent.clientX - rect.left) / rect.width) * 100;
          const y = ((moveEvent.clientY - rect.top) / rect.height) * 100;

          onPositionChange(nodeId, clamp(x, 0, 100), clamp(y, 0, 100));
        });
      };

      const onUp = () => {
        el.releasePointerCapture(e.pointerId);
        setIsDragging(false);
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [nodeId, pitchElementRef, onPositionChange]
  );

  return { onPointerDown, isDragging };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
