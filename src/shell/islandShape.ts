import type { IslandMode } from "../core/types";

/** Size and corner radius of the island, in logical px. */
export interface IslandShape {
  width: number;
  height: number;
  radius: number;
}

export const COMPACT_HEIGHT_PX = 34;
const COMPACT_WIDTH_PX = 196;
const ACTIVE_WIDTH_PX = 300;
const HOVER_WIDTH_PX = 360;
const HOVER_HEIGHT_PX = 62;
const EXPANDED_WIDTH_PX = 480;
const EXPANDED_RADIUS_PX = 30;

/**
 * Shape for a mode. A pill's radius is half its height so it stays a capsule while it grows;
 * the open island gets a fixed, softer radius. `active` = a module has something to show.
 */
export function islandShape(mode: IslandMode, active: boolean, expandedHeight: number): IslandShape {
  switch (mode) {
    case "compact": {
      const width = active ? ACTIVE_WIDTH_PX : COMPACT_WIDTH_PX;
      return { width, height: COMPACT_HEIGHT_PX, radius: COMPACT_HEIGHT_PX / 2 };
    }
    case "hover":
      return { width: HOVER_WIDTH_PX, height: HOVER_HEIGHT_PX, radius: HOVER_HEIGHT_PX / 2 };
    case "expanded":
      return { width: EXPANDED_WIDTH_PX, height: expandedHeight, radius: EXPANDED_RADIUS_PX };
  }
}
