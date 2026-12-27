import type { ReactNode } from "react";

/**
 * Tabs of the open island. "overview" (clock) and "media" share the first slot by default:
 * the music takes the overview's place while it plays.
 */
export type TabId = "overview" | "media" | "system" | "drop" | "timers" | "notes" | "apps" | "assistants" | "agents";

/** Where a content lives: a tab, or the notifications list opened from the bar's bell. */
export type Placement = TabId | "notifications";

/** Kinds of badge the user can hide from the closed island (settings section "compact"). */
export type PillItem = "time" | "media" | "notifications" | "system" | "timers" | "agents";

/** What is going on, for things that react to it (the companion): music playing, a timer
 *  running, an alert to see. */
export type AmbientSignal = "music" | "timer" | "alert";

/** What a module contributes to the island. Modules never touch the shell directly. */
export interface IslandContent {
  id: string;
  /** Higher = shown first (badge in compact mode, first panel when expanded). */
  priority: number;
  /** Short live content for the compact island; null = nothing to show there right now. */
  badge: ReactNode | null;
  panel: ReactNode;
  /** Minimum height of `panel` in px; the island then follows the height it really takes. */
  panelHeight: number;
  /** The tab (or the notifications list) that shows this content. */
  tab: Placement;
  /** Number shown as a badge on its tab (e.g. files on the shelf); omitted = no badge. */
  count?: number;
  /** Which "Île au repos" setting can hide the badge; omitted = always shown. */
  pill?: PillItem;
  /** The badge is short (the time): the closed island keeps its resting width. */
  narrow?: boolean;
  /** A small mark kept at the closed island's edge whatever badge shows (camera in use). */
  indicator?: ReactNode | null;
  /** What this content says is happening right now; omitted = nothing in particular. */
  signal?: AmbientSignal;
}

/** Signals the modules give (music playing, timer running, alert), without duplicates. */
export function signalsOf(contents: readonly IslandContent[]): AmbientSignal[] {
  return [...new Set(contents.flatMap((c) => (c.signal ? [c.signal] : [])))];
}

const PANEL_GAP_PX = 14;
const PANEL_PADDING_PX = 22;
export const MIN_EXPANDED_HEIGHT_PX = 110;
/** Must stay below the window height (tauri.conf.json, minus the edge gap). */
export const MAX_EXPANDED_HEIGHT_PX = 660;

/** Most important first; ties keep the given order. Returns a new array. */
export function orderContents(contents: readonly IslandContent[]): IslandContent[] {
  return contents
    .map((content, index) => ({ content, index }))
    .sort((a, b) => b.content.priority - a.content.priority || a.index - b.index)
    .map(({ content }) => content);
}

/** The content whose badge the compact island shows: the most important one that has a badge. */
export function badgeContent(ordered: readonly IslandContent[]): IslandContent | undefined {
  return ordered.find((c) => c.badge !== null && c.badge !== undefined);
}

/** Expanded island height for the stacked panels, plus `chromePx` (e.g. the tab bar). */
export function expandedHeight(contents: readonly IslandContent[], chromePx = 0, measured: Readonly<Record<string, number>> = {}): number {
  if (contents.length === 0) return Math.min(MAX_EXPANDED_HEIGHT_PX, MIN_EXPANDED_HEIGHT_PX + chromePx);
  const panels = contents.reduce((sum, c) => sum + Math.max(c.panelHeight, measured[c.id] ?? 0), 0);
  const gaps = PANEL_GAP_PX * (contents.length - 1);
  const natural = panels + gaps + PANEL_PADDING_PX * 2 + chromePx;
  return Math.min(MAX_EXPANDED_HEIGHT_PX, Math.max(MIN_EXPANDED_HEIGHT_PX, natural));
}
