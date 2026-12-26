import type { ShelfItem } from "./types";

/** Above the clipboard, below media and agents. */
export const SHELF_PRIORITY = 4;
/** A file being dragged over the island is what matters most right now. */
export const HOVER_PRIORITY = 110;
export const SHELF_PANEL_HEIGHT = 84;
export const DROP_HINT_HEIGHT = 40;
const MAX_KIND_CHARS = 4;

/** Short badge for a tile: "DOS" for folders, the extension otherwise. */
export function kindLabel(item: ShelfItem): string {
  if (item.isDir) return "DOS";
  const dot = item.name.lastIndexOf(".");
  if (dot <= 0 || dot === item.name.length - 1) return "FIC";
  return item.name.slice(dot + 1, dot + 1 + MAX_KIND_CHARS).toUpperCase();
}

/** How long a failed archive message stays. */
export const BUNDLE_ERROR_MS = 4000;

/** "2026-12-26" in local time: names the archive. */
export function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export type BundleStatus = "idle" | "busy" | "failed";

export function bundleLabel(status: BundleStatus): string {
  return status === "busy" ? "Compression…" : status === "failed" ? "Archive impossible" : "ZIP";
}

export function shelfTitle(count: number): string {
  return count === 1 ? "Étagère · 1 élément" : `Étagère · ${count} éléments`;
}

export function tileTitle(item: ShelfItem): string {
  return item.missing ? `${item.name} (déplacé ou supprimé)` : `${item.name} — glisser pour copier ailleurs`;
}
