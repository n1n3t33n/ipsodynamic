import { describe, expect, it } from "vitest";
import {
  DEFAULT_LYRICS_SETTINGS,
  lineIndexAt,
  lyricsView,
  lyricWindow,
  msUntilNextLine,
  readLyricsSettings,
  rowDistance,
  scrollOffset,
  scrollRows,
} from "./lyrics";
import type { LyricLine, LyricsStatus } from "./types";

const lines: LyricLine[] = [
  { timeMs: 1000, text: "one" },
  { timeMs: 2000, text: "" },
  { timeMs: 3000, text: "three" },
];

describe("synced lyrics", () => {
  it("finds the line being sung", () => {
    expect(lineIndexAt(lines, 0)).toBe(-1);
    expect(lineIndexAt(lines, 1000)).toBe(0);
    expect(lineIndexAt(lines, 2999)).toBe(1);
    expect(lineIndexAt(lines, 99999)).toBe(2);
    expect(lineIndexAt([], 5)).toBe(-1);
  });

  it("knows when the next line starts", () => {
    expect(msUntilNextLine(lines, 500)).toBe(500);
    expect(msUntilNextLine(lines, 2500)).toBe(500);
    expect(msUntilNextLine(lines, 3000)).toBeNull();
  });

  it("shows the lines around the current one, gaps as empty", () => {
    expect(lyricWindow(lines, 1, "three")).toEqual([
      { key: 0, role: "previous", text: "one" },
      { key: 1, role: "current", text: null },
      { key: 2, role: "next", text: "three" },
    ]);
    expect(lyricWindow(lines, -1, "three")).toEqual([
      { key: -1, role: "current", text: null },
      { key: 0, role: "next", text: "one" },
    ]);
    expect(lyricWindow(lines, 2, "one")).toEqual([{ key: 2, role: "current", text: "three" }]);
  });
});

describe("lyrics settings and views", () => {
  it("reads the media section with safe defaults", () => {
    expect(readLyricsSettings({})).toEqual(DEFAULT_LYRICS_SETTINGS);
    expect(readLyricsSettings({ media: { lyrics: false, lyricsLines: "one", lyricsOffset: 9000, lyricsPlain: "x", lyricsMotion: "fade" } })).toEqual({
      enabled: false,
      lines: "one",
      offsetMs: 3000,
      plain: true,
      searchLink: true,
      motion: "fade",
    });
  });

  it("offers a search when nothing was found, else takes no space", () => {
    const missing: LyricsStatus = { kind: "ready", lyrics: { kind: "missing" } };
    expect(lyricsView(missing, DEFAULT_LYRICS_SETTINGS)).toEqual({ kind: "note", text: "Pas de paroles trouvées", search: true });
    expect(lyricsView(missing, { ...DEFAULT_LYRICS_SETTINGS, searchLink: false })).toBeNull();
    expect(lyricsView({ kind: "loading" }, DEFAULT_LYRICS_SETTINGS)?.kind).toBe("note");
  });

  it("shows plain text only when allowed", () => {
    const plain: LyricsStatus = { kind: "ready", lyrics: { kind: "plain", lines: ["a"] } };
    expect(lyricsView(plain, DEFAULT_LYRICS_SETTINGS)?.kind).toBe("plain");
    expect(lyricsView(plain, { ...DEFAULT_LYRICS_SETTINGS, plain: false })?.kind).toBe("note");
  });
});

describe("scrolling lyrics", () => {
  const lines = [
    { timeMs: 1000, text: "first" },
    { timeMs: 2000, text: "" },
    { timeMs: 3000, text: "third" },
  ];

  it("opens with a silence row and marks gaps", () => {
    expect(scrollRows(lines)).toEqual([
      { key: -1, text: null },
      { key: 0, text: "first" },
      { key: 1, text: null },
      { key: 2, text: "third" },
    ]);
  });

  it("centres the sung row in the viewport", () => {
    expect(scrollOffset(-1, 26, 78)).toBe(26);
    expect(scrollOffset(0, 26, 78)).toBe(0);
    expect(scrollOffset(2, 26, 78)).toBe(-52);
    expect(scrollOffset(-5, 26, 78)).toBe(26);
  });

  it("ranks rows by distance from the sung one", () => {
    expect(rowDistance(2, 2)).toBe(0);
    expect(rowDistance(1, 2)).toBe(1);
    expect(rowDistance(3, 2)).toBe(1);
    expect(rowDistance(-1, 3)).toBe(2);
    expect(rowDistance(-1, -1)).toBe(0);
  });
});
