import { useCallback, useRef, useState } from "react";
import { resolveZone } from "../utils/zone-map";

interface UseNodeDragOptions {
  nodeId: string;
  onDragStateChange?: (
    isDragging: boolean,
    activeZoneId: string | null
  ) => void;
  onPositionChange: (nodeId: string, x: number, y: number) => void;
  pitchElementRef: React.RefObject<HTMLElement | null>;
}

export function useNodeDrag({
  nodeId,
  onPositionChange,
  onDragStateChange,
  pitchElementRef,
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

      const pitch = pitchElementRef.current;
      if (pitch && onDragStateChange) {
        const rect = pitch.getBoundingClientRect();
        const ix = ((e.clientX - rect.left) / rect.width) * 100;
        const iy = ((e.clientY - rect.top) / rect.height) * 100;
        const zone = resolveZone(ix, iy);
        onDragStateChange(true, zone.id);
      }

      const onMove = (moveEvent: PointerEvent) => {
        if (rafRef.current !== null) {
          return;
        }
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null;
          const p = pitchElementRef.current;
          if (!p) {
            return;
          }

          const rect = p.getBoundingClientRect();
          const x = ((moveEvent.clientX - rect.left) / rect.width) * 100;
          const y = ((moveEvent.clientY - rect.top) / rect.height) * 100;
          const cx = clamp(x, 0, 100);
          const cy = clamp(y, 0, 100);

          const zone = resolveZone(cx, cy);
          onDragStateChange?.(true, zone.id);
          onPositionChange(nodeId, cx, cy);
        });
      };

      const onUp = (upEvent: PointerEvent) => {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }

        const p = pitchElementRef.current;
        if (p) {
          const rect = p.getBoundingClientRect();
          const x = ((upEvent.clientX - rect.left) / rect.width) * 100;
          const y = ((upEvent.clientY - rect.top) / rect.height) * 100;
          const cx = clamp(x, 0, 100);
          const cy = clamp(y, 0, 100);
          const zone = resolveZone(cx, cy);
          onPositionChange(nodeId, zone.snapX, zone.snapY);
        }

        el.releasePointerCapture(e.pointerId);
        setIsDragging(false);
        onDragStateChange?.(false, null);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [nodeId, pitchElementRef, onPositionChange, onDragStateChange]
  );

  return { onPointerDown, isDragging };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
