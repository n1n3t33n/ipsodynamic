import { ago } from "../../core/time";
import type { NotificationsState, NotificationView } from "./types";

/** A fresh notification: above media and agents at work, below a waiting agent and the OSD. */
export const NEW_PRIORITY = 80;
/** The list itself sits low in the expanded island. */
export const PANEL_PRIORITY = 2;
export const BADGE_VISIBLE_MS = 6000;
export const EMPTY_STATE: NotificationsState = { active: false, followedCount: 0, items: [] };

const HEADER_PX = 18;
const HEADER_GAP_PX = 6;
const ONE_LINE_ROW_PX = 22;
const TWO_LINE_ROW_PX = 38;
const ROW_GAP_PX = 4;
export const HINT_PANEL_HEIGHT = HEADER_PX + HEADER_GAP_PX + 32;

/** What the island shows for this module: nothing, the list, or how to follow apps. */
export type NotificationsDisplay = "none" | "list" | "hint";

export function displayFor(state: NotificationsState): NotificationsDisplay {
  if (!state.active) return "none";
  if (state.followedCount === 0) return "hint";
  return state.items.length > 0 ? "list" : "none";
}

/** Compact badge text: the app, plus the title when the detail level allows it. */
export function badgeText(view: NotificationView): string {
  return view.title ? `${view.app} · ${view.title}` : view.app;
}

export function rowHeight(view: NotificationView): number {
  return view.body ? TWO_LINE_ROW_PX : ONE_LINE_ROW_PX;
}

export function listPanelHeight(items: readonly NotificationView[]): number {
  if (items.length === 0) return HEADER_PX;
  const rows = items.reduce((sum, item) => sum + rowHeight(item), 0);
  return HEADER_PX + HEADER_GAP_PX + rows + ROW_GAP_PX * (items.length - 1);
}

/** First line of a row: the title, or the app name when the title is hidden. */
export function rowHeadline(view: NotificationView): string {
  return view.title ?? view.app;
}

/** Right-hand text of a row: the app (unless already the headline) and the age. */
export function rowMeta(view: NotificationView, nowMs: number): string {
  const age = ago(view.createdMs, nowMs);
  return view.title ? `${view.app} · ${age}` : age;
}
