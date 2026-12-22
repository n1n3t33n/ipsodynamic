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
