import { describe, expect, it } from "vitest";
import { currentPositionMs, formatTime, headline, mediaPriority, progressRatio } from "./progress";
import type { MediaState } from "./types";

const state = (over: Partial<MediaState>): MediaState => ({
  app: "Spotify",
  title: "Song",
  artist: "Band",
  album: "",
  status: "playing",
  canToggle: true,
  canNext: true,
  canPrevious: true,
  canSeek: true,
  positionMs: 10_000,
  durationMs: 200_000,
  positionAtMs: 1_000_000,
  artwork: null,
  ...over,
});

describe("media progress", () => {
  it("extrapolates the position only while playing", () => {
    expect(currentPositionMs(state({}), 1_005_000)).toBe(15_000);
    expect(currentPositionMs(state({ status: "paused" }), 1_005_000)).toBe(10_000);
  });

  it("never goes past the end or before the start", () => {
    expect(currentPositionMs(state({}), 9_999_999_999)).toBe(200_000);
    expect(currentPositionMs(state({}), 0)).toBe(10_000);
    expect(currentPositionMs(state({ positionAtMs: 0 }), 5_000_000)).toBe(10_000);
  });

  it("computes a bounded ratio", () => {
    expect(progressRatio(50, 200)).toBe(0.25);
    expect(progressRatio(10, 0)).toBe(0);
    expect(progressRatio(500, 200)).toBe(1);
  });

  it("formats durations", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(75_000)).toBe("1:15");
    expect(formatTime(3_725_000)).toBe("1:02:05");
    expect(formatTime(-5)).toBe("0:00");
  });

  it("ranks playing above paused and builds the headline", () => {
    expect(mediaPriority(state({}))).toBeGreaterThan(mediaPriority(state({ status: "paused" })));
    expect(headline(state({}))).toBe("Song — Band");
    expect(headline(state({ artist: "" }))).toBe("Song");
  });
});
