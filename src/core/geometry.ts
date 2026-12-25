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

/** Screen edge the island hangs from. */
export type DockEdge = "top" | "bottom";

/**
 * Extends the hit area to the window edge on the island's side, so a floating island still
 * reacts when the mouse is pushed against the screen edge (the easiest place to reach).
 */
export function reachEdge(rect: IslandRect, edge: DockEdge, windowHeight: number): IslandRect {
  if (edge === "top") return { ...rect, y: 0, height: rect.height + Math.max(0, rect.y) };
  return { ...rect, height: Math.max(rect.height, windowHeight - rect.y) };
}
