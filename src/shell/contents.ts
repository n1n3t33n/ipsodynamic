import type { ReactNode } from "react";

/** What a module contributes to the island. Modules never touch the shell directly. */
export interface IslandContent {
  id: string;
  /** Higher = shown first (badge in compact mode, first panel when expanded). */
  priority: number;
  badge: ReactNode;
  panel: ReactNode;
  /** Height of `panel` in px, so the island can animate to the right size. */
  panelHeight: number;
}

export const PANEL_GAP_PX = 14;
export const PANEL_PADDING_PX = 22;
export const MIN_EXPANDED_HEIGHT_PX = 110;

/** Most important first; ties keep the given order. Returns a new array. */
export function orderContents(contents: readonly IslandContent[]): IslandContent[] {
  return contents
    .map((content, index) => ({ content, index }))
    .sort((a, b) => b.content.priority - a.content.priority || a.index - b.index)
    .map(({ content }) => content);
}

/** Expanded island height for the stacked panels. */
export function expandedHeight(contents: readonly IslandContent[]): number {
  if (contents.length === 0) return MIN_EXPANDED_HEIGHT_PX;
  const panels = contents.reduce((sum, c) => sum + c.panelHeight, 0);
  const gaps = PANEL_GAP_PX * (contents.length - 1);
  return Math.max(MIN_EXPANDED_HEIGHT_PX, panels + gaps + PANEL_PADDING_PX * 2);
}
