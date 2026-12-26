import type { AppsState } from "./types";

/** Always last in the expanded island: a toolbox, not news. */
export const APPS_PRIORITY = 0;
export const EMPTY_APPS: AppsState = { active: false, apps: [], presets: [] };
/** How the grid is laid out (the "Apps" section of the settings). */
export interface AppsLayout {
  columns: number;
  showLabels: boolean;
}
export const DEFAULT_LAYOUT: AppsLayout = { columns: 6, showLabels: true };
/** Beyond this, the grid scrolls inside the page. */
const MAX_VISIBLE_ROWS = 3;
export const LAUNCH_FEEDBACK_MS = 900;
export const ERROR_VISIBLE_MS = 3500;

const HEADER_PX = 22;
const HEADER_GAP_PX = 8;
const TILE_ROW_PX = 62;
const BARE_TILE_ROW_PX = 48;
const ROW_GAP_PX = 4;
const EMPTY_PX = 56;
const ADD_VIEW_PX = 132;

export type AppsView = "grid" | "add";

export function appsPanelHeight(count: number, view: AppsView, layout: AppsLayout = DEFAULT_LAYOUT): number {
  if (view === "add") return HEADER_PX + HEADER_GAP_PX + ADD_VIEW_PX;
  if (count === 0) return HEADER_PX + HEADER_GAP_PX + EMPTY_PX;
  const rows = Math.min(MAX_VISIBLE_ROWS, Math.ceil(count / layout.columns));
  return HEADER_PX + HEADER_GAP_PX + rows * tileRowPx(layout) + (rows - 1) * ROW_GAP_PX;
}

/** Height of one row of tiles: shorter without the names. */
export function tileRowPx(layout: AppsLayout): number {
  return layout.showLabels ? TILE_ROW_PX : BARE_TILE_ROW_PX;
}

/** The ids with `id` moved to `index` (clamped); a new array, the input is untouched. */
export function moveId(ids: readonly string[], id: string, index: number): string[] {
  const from = ids.indexOf(id);
  if (from < 0) return [...ids];
  const rest = ids.filter((x) => x !== id);
  const to = Math.min(rest.length, Math.max(0, index));
  return [...rest.slice(0, to), id, ...rest.slice(to)];
}

export interface Point {
  x: number;
  y: number;
}

/** Index of the slot whose centre is closest to the pointer (-1 without slots). */
export function nearestSlot(centers: readonly Point[], x: number, y: number): number {
  let best = -1;
  let bestDistance = Infinity;
  centers.forEach((c, i) => {
    const distance = Math.hypot(c.x - x, c.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  });
  return best;
}

/** Alt + arrows move the focused tile: ±1 sideways, ±one row up or down. */
export function keyboardShift(key: string, altKey: boolean, columns: number = DEFAULT_LAYOUT.columns): number | null {
  if (!altKey) return null;
  switch (key) {
    case "ArrowLeft":
      return -1;
    case "ArrowRight":
      return 1;
    case "ArrowUp":
      return -columns;
    case "ArrowDown":
      return columns;
    default:
      return null;
  }
}

/** One or two letters for a tile without a glyph: initials of the first two words. */
export function monogram(label: string): string {
  const words = label.trim().split(/[\s._-]+/).filter(Boolean);
  if (words.length === 0) return "?";
  const letters = words.length > 1 ? words[0][0] + words[1][0] : words[0][0];
  return letters.toUpperCase();
}

/** Hue of a tile: chosen for the built-in tiles, derived from the name for the others. */
const KNOWN_HUES: Record<string, number> = {
  "tool:vscode": 222,
  "tool:terminal": 265,
  "ms-settings:": 210,
  "ms-screenclip:": 330,
  "calculator:": 28,
  "spotify:": 145,
  "msnweather:": 200,
};

export function tileHue(target: string, label: string): number {
  const known = KNOWN_HUES[target.toLowerCase()];
  if (known !== undefined) return known;
  let hash = 0;
  for (const char of label.toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % 360;
}

/** Readable message for an error coming back from Rust. */
export function errorMessage(error: unknown, prefix = "Impossible d'ouvrir"): string {
  const text = typeof error === "string" ? error : error instanceof Error ? error.message : "";
  return text ? `${prefix} : ${text}` : prefix;
}
