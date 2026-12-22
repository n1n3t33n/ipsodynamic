import type { ShortcutsState, ShortcutTarget } from "./types";

/** Always last in the expanded island: a toolbox, not news. */
export const SHORTCUTS_PRIORITY = 0;
export const EMPTY_STATE: ShortcutsState = { active: false, projects: [] };
export const COLUMNS = 4;
export const OPENED_FEEDBACK_MS = 1200;
export const ERROR_VISIBLE_MS = 4000;
const HEADER_PX = 24;
const HEADER_GAP_PX = 6;
const CHIP_ROW_PX = 28;
const CHIP_GAP_PX = 6;

export function shortcutsPanelHeight(projectCount: number): number {
  const rows = Math.ceil(projectCount / COLUMNS);
  if (rows === 0) return HEADER_PX;
  return HEADER_PX + HEADER_GAP_PX + rows * CHIP_ROW_PX + (rows - 1) * CHIP_GAP_PX;
}

/** Stable key of a target, to mark the button that was just used. */
export function targetKey(target: ShortcutTarget): string {
  return target.kind === "project" ? `project:${target.id}` : target.kind;
}

/** Readable message for an error coming back from Rust. */
export function errorMessage(error: unknown): string {
  const text = typeof error === "string" ? error : error instanceof Error ? error.message : "";
  return text ? `Impossible d'ouvrir : ${text}` : "Impossible d'ouvrir";
}
