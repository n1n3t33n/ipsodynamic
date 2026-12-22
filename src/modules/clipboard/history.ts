import type { ClipEntry } from "./types";

/** Below the media and agents, above the system status row. */
export const CLIPBOARD_PRIORITY = 3;
export const MAX_ROWS = 4;
export const COPIED_FEEDBACK_MS = 1200;
const HEADER_PX = 18;
const HEADER_GAP_PX = 6;
const ROW_PX = 26;

export function visibleEntries(entries: readonly ClipEntry[]): ClipEntry[] {
  return entries.slice(0, MAX_ROWS);
}

export function clipboardPanelHeight(rows: number): number {
  return HEADER_PX + HEADER_GAP_PX + Math.min(rows, MAX_ROWS) * ROW_PX;
}

/** "il y a 3 min" style age of a copy. */
export function ago(thenMs: number, nowMs: number): string {
  const seconds = Math.max(0, Math.round((nowMs - thenMs) / 1000));
  if (seconds < 45) return "à l'instant";
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  return `il y a ${Math.round(hours / 24)} j`;
}

/** Hint for long copies, empty for short one-liners. */
export function sizeHint(entry: ClipEntry): string {
  if (entry.lines > 1) return `${entry.lines} lignes`;
  return entry.chars > 60 ? `${entry.chars} car.` : "";
}

/** Right-hand text of a row: feedback after a copy, else size hint and age. */
export function entryMeta(entry: ClipEntry, nowMs: number, copiedId: number | null): string {
  if (copiedId === entry.id) return "Copié ✓";
  return [sizeHint(entry), ago(entry.copiedMs, nowMs)].filter(Boolean).join(" · ");
}
