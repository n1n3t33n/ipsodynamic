import type { ReactNode } from "react";

/** What a module contributes to the island. Modules never touch the shell directly. */
export interface IslandContent {
  id: string;
  /** Higher = shown first (badge in compact mode, first panel when expanded). */
  priority: number;
  /** Short live content for the compact island; null = nothing to show there right now. */
  badge: ReactNode | null;
  panel: ReactNode;
  /** Height of `panel` in px, so the island can animate to the right size. */
  panelHeight: number;
}

export const PANEL_GAP_PX = 14;
export const PANEL_PADDING_PX = 22;
export const MIN_EXPANDED_HEIGHT_PX = 110;
/** Must stay below the window height (tauri.conf.json); taller content scrolls. */
export const MAX_EXPANDED_HEIGHT_PX = 440;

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

/** Expanded island height for the stacked panels. */
export function expandedHeight(contents: readonly IslandContent[]): number {
  if (contents.length === 0) return MIN_EXPANDED_HEIGHT_PX;
  const panels = contents.reduce((sum, c) => sum + c.panelHeight, 0);
  const gaps = PANEL_GAP_PX * (contents.length - 1);
  const natural = panels + gaps + PANEL_PADDING_PX * 2;
  return Math.min(MAX_EXPANDED_HEIGHT_PX, Math.max(MIN_EXPANDED_HEIGHT_PX, natural));
}
