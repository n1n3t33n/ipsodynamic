import type { IslandRect } from "./types";

interface BoxLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Converts a DOM box to the rect sent to Rust; null when the box cannot be hit. */
export function toIslandRect(box: BoxLike): IslandRect | null {
  const values = [box.left, box.top, box.width, box.height];
  if (!values.every(Number.isFinite) || box.width <= 0 || box.height <= 0) {
    return null;
  }
  return { x: box.left, y: box.top, width: box.width, height: box.height };
}

/**
 * Extends the hit area up to the top of the window, so a floating island still reacts when
 * the mouse is pushed against the screen edge (the easiest place to reach).
 */
export function reachTopEdge(rect: IslandRect): IslandRect {
  return { ...rect, y: 0, height: rect.height + Math.max(0, rect.y) };
}
