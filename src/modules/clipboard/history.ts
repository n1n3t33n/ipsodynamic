import { ago } from "../../core/time";
import type { ClipEntry } from "./types";

/** Below the media and agents, above the system status row. */
export const CLIPBOARD_PRIORITY = 3;
export const MAX_ROWS = 4;
export const COPIED_FEEDBACK_MS = 1200;
export const COPIED_LABEL = "Copié";
const HEADER_PX = 18;
const HEADER_GAP_PX = 6;
const ROW_PX = 26;

export function visibleEntries(entries: readonly ClipEntry[]): ClipEntry[] {
  return entries.slice(0, MAX_ROWS);
}

export function clipboardPanelHeight(rows: number): number {
  return HEADER_PX + HEADER_GAP_PX + Math.min(rows, MAX_ROWS) * ROW_PX;
}

/** Hint for long copies, empty for short one-liners. */
export function sizeHint(entry: ClipEntry): string {
  if (entry.lines > 1) return `${entry.lines} lignes`;
  return entry.chars > 60 ? `${entry.chars} car.` : "";
}

/** Right-hand text of a row: feedback after a copy, else size hint and age. */
export function entryMeta(entry: ClipEntry, nowMs: number, copiedId: number | null): string {
  if (copiedId === entry.id) return COPIED_LABEL;
  return [sizeHint(entry), ago(entry.copiedMs, nowMs)].filter(Boolean).join(" · ");
}
