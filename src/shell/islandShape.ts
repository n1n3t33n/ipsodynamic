import type { DockEdge } from "../core/geometry";
import type { IslandMode } from "../core/types";
import type { ShellSettings } from "./shellSettings";

/** Size and corner radius of the island, in logical px. */
export interface IslandShape {
  width: number;
  height: number;
  radius: number;
}

export type IslandGeometry = ShellSettings["island"];

/** Height of the "line" resting style; the hit area still reaches the screen edge. */
export const LINE_HEIGHT_PX = 6;
const LINE_WIDTH_RATIO = 0.6;

/**
 * Shape for a mode. A pill's radius is half its height so it stays a capsule while it grows;
 * the open island uses the chosen radius. `active` = a module has something to show;
 * `empty` = the closed island shows nothing at all (it may then shrink to a line).
 */
export function islandShape(mode: IslandMode, active: boolean, expandedHeight: number, g: IslandGeometry, empty = false, vertical = false): IslandShape {
  if (mode === "expanded") return { width: g.expandedWidth, height: expandedHeight, radius: Math.min(g.openRadius, expandedHeight / 2) };
  // On a side edge the closed pill stands up: same sizes, width and height swapped.
  const pill = pillShape(mode, active, g, empty);
  return vertical ? { width: pill.height, height: pill.width, radius: pill.radius } : pill;
}

function pillShape(mode: Exclude<IslandMode, "expanded">, active: boolean, g: IslandGeometry, empty: boolean): IslandShape {
  switch (mode) {
    case "compact":
      if (empty && g.idleStyle === "line") {
        return { width: Math.round(g.idleWidth * LINE_WIDTH_RATIO), height: LINE_HEIGHT_PX, radius: LINE_HEIGHT_PX / 2 };
      }
      return { width: active ? g.activeWidth : g.idleWidth, height: g.pillHeight, radius: g.pillHeight / 2 };
    case "hover": {
      // Never smaller than the pill it grows from.
      const width = Math.max(g.hoverWidth, active ? g.activeWidth : g.idleWidth);
      const height = Math.max(g.hoverHeight, g.pillHeight);
      return { width, height, radius: height / 2 };
    }
  }
}

export interface CornerRadii {
  topLeft: number;
  topRight: number;
  bottomLeft: number;
  bottomRight: number;
}

/** Corner radii: a capsule rounds all four; a notch meets its screen edge with square corners. */
export function cornerRadii(shape: IslandShape, g: IslandGeometry, edge: DockEdge): CornerRadii {
  const r = shape.radius;
  if (g.style === "capsule") return { topLeft: r, topRight: r, bottomLeft: r, bottomRight: r };
  switch (edge) {
    case "top":
      return { topLeft: 0, topRight: 0, bottomLeft: r, bottomRight: r };
    case "bottom":
      return { topLeft: r, topRight: r, bottomLeft: 0, bottomRight: 0 };
    case "left":
      return { topLeft: 0, topRight: r, bottomLeft: 0, bottomRight: r };
    case "right":
      return { topLeft: r, topRight: 0, bottomLeft: r, bottomRight: 0 };
  }
}

/** Space between the screen edge and the island: only a capsule floats. */
export function islandGap(g: IslandGeometry): number {
  return g.style === "capsule" ? g.topGap : 0;
}
