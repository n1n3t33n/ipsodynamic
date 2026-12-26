import type { SettingsValues } from "../../core/settings/types";
import type { MediaState } from "../media/types";
import type { LyricLine, LyricsSettings, LyricsStatus } from "./types";

/** Section of the media module's settings (`modules::media::settings_section`). */
const SECTION = "media";
export const DEFAULT_LYRICS_SETTINGS: LyricsSettings = {
  enabled: true,
  lines: "three",
  offsetMs: 0,
  plain: true,
  searchLink: true,
  motion: "scroll",
};
const MAX_OFFSET_MS = 3000;

export function readLyricsSettings(values: SettingsValues): LyricsSettings {
  const raw = values[SECTION] ?? {};
  const d = DEFAULT_LYRICS_SETTINGS;
  const offset = raw.lyricsOffset;
  return {
    enabled: typeof raw.lyrics === "boolean" ? raw.lyrics : d.enabled,
    lines: raw.lyricsLines === "one" ? "one" : "three",
    offsetMs: typeof offset === "number" && Number.isFinite(offset) ? Math.max(-MAX_OFFSET_MS, Math.min(MAX_OFFSET_MS, offset)) : d.offsetMs,
    plain: typeof raw.lyricsPlain === "boolean" ? raw.lyricsPlain : d.plain,
    searchLink: typeof raw.lyricsSearchLink === "boolean" ? raw.lyricsSearchLink : d.searchLink,
    motion: raw.lyricsMotion === "fade" ? "fade" : "scroll",
  };
}

/** Same song = same lyrics: a new lookup only when one of these changes. */
export function trackKey(state: MediaState): string {
  return `${state.title}\u0000${state.artist}\u0000${Math.round(state.durationMs / 1000)}`;
}

/** Index of the line being sung at `positionMs` (-1 before the first one). Binary search. */
export function lineIndexAt(lines: readonly LyricLine[], positionMs: number): number {
  let low = 0;
  let high = lines.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (lines[mid].timeMs <= positionMs) {
      found = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return found;
}

/** Milliseconds until the next line starts; null after the last one. */
export function msUntilNextLine(lines: readonly LyricLine[], positionMs: number): number | null {
  const next = lines[lineIndexAt(lines, positionMs) + 1];
  return next ? Math.max(0, next.timeMs - positionMs) : null;
}

export type LineRole = "previous" | "current" | "next";

/** One shown line; `key` is its index in the lyrics, so a line keeps its identity as it moves up. */
export interface WindowLine {
  key: number;
  role: LineRole;
  /** null = instrumental gap. */
  text: string | null;
}

/** The lines around `index` (only the current one in "one" mode); outside the lyrics = nothing. */
export function lyricWindow(lines: readonly LyricLine[], index: number, mode: LyricsSettings["lines"]): WindowLine[] {
  const slots: [number, LineRole][] = mode === "one" ? [[index, "current"]] : [[index - 1, "previous"], [index, "current"], [index + 1, "next"]];
  return slots
    .filter(([i, role]) => (i >= 0 && i < lines.length) || role === "current")
    .map(([i, role]) => ({ key: i, role, text: i >= 0 && i < lines.length && lines[i].text !== "" ? lines[i].text : null }));
}

export const LYRICS_HEIGHT = { three: 78, one: 36, plain: 110, note: 30 } as const;

/** Row height of the scrolling lyrics; the viewport shows three rows, or one. */
export const LYRIC_ROW_PX = { three: 26, one: 30 } as const;
/**
 * The scroll starts this long before a line is due, so the glide ends about when it is
 * sung instead of starting then.
 */
export const SCROLL_LEAD_MS = 180;

/** A row of the scrolling lyrics: row 0 is the silence before the first line. */
export interface ScrollRow {
  /** Index in the lyrics, -1 for the opening silence. */
  key: number;
  /** null = instrumental gap. */
  text: string | null;
}

export function scrollRows(lines: readonly LyricLine[]): ScrollRow[] {
  return [{ key: -1, text: null }, ...lines.map((line, i) => ({ key: i, text: line.text === "" ? null : line.text }))];
}

/** Vertical shift of the column that puts the line `index` (-1 = before the first) in the middle. */
export function scrollOffset(index: number, rowPx: number, viewportPx: number): number {
  const row = Math.max(-1, index) + 1;
  return viewportPx / 2 - (row + 0.5) * rowPx;
}

/** How far a row is from the sung one: 0 = sung, 1 = its neighbours, 2 = the rest. */
export function rowDistance(key: number, index: number): 0 | 1 | 2 {
  const d = Math.abs(key - Math.max(-1, index));
  return d === 0 ? 0 : d === 1 ? 1 : 2;
}

/** What the media page shows below the player; null = nothing (and no space taken). */
export type LyricsView =
  | { kind: "synced"; lines: LyricLine[] }
  | { kind: "plain"; lines: string[] }
  /** `search`: offer the Genius search button. */
  | { kind: "note"; text: string; search: boolean };

export function lyricsView(status: LyricsStatus, settings: LyricsSettings): LyricsView | null {
  const search = settings.searchLink;
  if (status.kind === "loading") return { kind: "note", text: "Recherche des paroles…", search: false };
  if (status.kind === "error") return { kind: "note", text: "Paroles indisponibles pour le moment", search };
  const { lyrics } = status;
  switch (lyrics.kind) {
    case "synced":
      return { kind: "synced", lines: lyrics.lines };
    case "plain":
      return settings.plain ? { kind: "plain", lines: lyrics.lines } : { kind: "note", text: "Pas de paroles synchronisées", search };
    case "instrumental":
      return { kind: "note", text: "Morceau instrumental", search: false };
    case "missing":
      return search ? { kind: "note", text: "Pas de paroles trouvées", search } : null;
  }
}

export function lyricsViewHeight(view: LyricsView, settings: LyricsSettings): number {
  if (view.kind === "synced") return LYRICS_HEIGHT[settings.lines];
  return view.kind === "plain" ? LYRICS_HEIGHT.plain : LYRICS_HEIGHT.note;
}
