import { useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject } from "react";
import { progressRatio } from "./progress";
import { keyedPosition, positionAt, ratioAt } from "./seek";

export interface SeekBarController {
  trackRef: RefObject<HTMLDivElement | null>;
  /** 0-1, the dragged position while dragging. */
  ratio: number;
  /** The time to print under the bar. */
  shownMs: number;
  dragging: boolean;
  handlers: {
    onPointerDown: (event: PointerEvent) => void;
    onPointerMove: (event: PointerEvent) => void;
    onPointerUp: (event: PointerEvent) => void;
    onPointerCancel: () => void;
    onClick: (event: MouseEvent) => void;
    onKeyDown: (event: KeyboardEvent) => void;
  };
}

/**
 * Controller of the progress bar: press or drag to choose a position (sent on release),
 * arrow keys for 5 s steps. Every event stays on the bar, so the island does not close
 * or change tab.
 */
export function useSeekBar(positionMs: number, durationMs: number, enabled: boolean, onSeek: (ms: number) => void): SeekBarController {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragRatio, setDragRatio] = useState<number | null>(null);

  const ratioOf = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    return rect ? ratioAt(clientX, rect.left, rect.width) : 0;
  };

  const onPointerDown = (event: PointerEvent) => {
    event.stopPropagation();
    if (!enabled || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragRatio(ratioOf(event.clientX));
  };
  const onPointerMove = (event: PointerEvent) => {
    if (dragRatio === null) return;
    event.stopPropagation();
    setDragRatio(ratioOf(event.clientX));
  };
  const onPointerUp = (event: PointerEvent) => {
    event.stopPropagation();
    if (dragRatio === null) return;
    onSeek(positionAt(ratioOf(event.clientX), durationMs));
    setDragRatio(null);
  };
  const onPointerCancel = () => setDragRatio(null);
  const onClick = (event: MouseEvent) => event.stopPropagation();
  const onKeyDown = (event: KeyboardEvent) => {
    if (!enabled) return;
    const next = keyedPosition(event.key, positionMs, durationMs);
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    onSeek(next);
  };

  const dragging = dragRatio !== null;
  return {
    trackRef,
    ratio: dragRatio ?? progressRatio(positionMs, durationMs),
    shownMs: dragging ? positionAt(dragRatio, durationMs) : positionMs,
    dragging,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onClick, onKeyDown },
  };
}
