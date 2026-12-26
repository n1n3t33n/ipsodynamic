import { describe, expect, it } from "vitest";
import { keyedPosition, positionAt, ratioAt, SEEK_HOLD_MS, SEEK_KEY_STEP_MS, withPendingSeek } from "./seek";
import { coverBackdrop, readMediaSettings, DEFAULT_MEDIA_SETTINGS } from "./settings";
import type { MediaState } from "./types";

const reported: MediaState = {
  app: "Player",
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
  positionAtMs: 1_000,
  artwork: null,
};

describe("withPendingSeek", () => {
  const pending = { positionMs: 90_000, atMs: 5_000 };

  it("shows the asked position until the player reports a newer one", () => {
    expect(withPendingSeek(reported, pending, 5_500)).toMatchObject({ positionMs: 90_000, positionAtMs: 5_000 });
    const confirmed = { ...reported, positionMs: 90_400, positionAtMs: 5_400 };
    expect(withPendingSeek(confirmed, pending, 5_500)).toBe(confirmed);
  });

  it("gives up after the hold, and does nothing without a request", () => {
    expect(withPendingSeek(reported, pending, 5_000 + SEEK_HOLD_MS + 1)).toBe(reported);
    expect(withPendingSeek(reported, null, 5_500)).toBe(reported);
  });
});

describe("bar geometry", () => {
  it("turns a pointer x into a share of the track, clamped", () => {
    expect(ratioAt(150, 100, 200)).toBe(0.25);
    expect(ratioAt(50, 100, 200)).toBe(0);
    expect(ratioAt(400, 100, 200)).toBe(1);
    expect(ratioAt(150, 100, 0)).toBe(0);
  });

  it("turns a share into a position", () => {
    expect(positionAt(0.5, 200_000)).toBe(100_000);
    expect(positionAt(2, 200_000)).toBe(200_000);
    expect(positionAt(0.5, -1)).toBe(0);
  });
});

describe("keyedPosition", () => {
  it("steps with the arrows and pages, within the track", () => {
    expect(keyedPosition("ArrowRight", 10_000, 200_000)).toBe(10_000 + SEEK_KEY_STEP_MS);
    expect(keyedPosition("ArrowLeft", 2_000, 200_000)).toBe(0);
    expect(keyedPosition("PageUp", 198_000, 200_000)).toBe(200_000);
    expect(keyedPosition("Home", 50_000, 200_000)).toBe(0);
    expect(keyedPosition("End", 50_000, 200_000)).toBe(200_000);
  });

  it("ignores other keys", () => {
    expect(keyedPosition("Enter", 50_000, 200_000)).toBeNull();
  });
});

describe("readMediaSettings", () => {
  it("keeps the defaults for missing or odd values", () => {
    expect(readMediaSettings({})).toEqual(DEFAULT_MEDIA_SETTINGS);
    expect(readMediaSettings({ media: { barStyle: "neon", backdrop: "yes" } })).toEqual(DEFAULT_MEDIA_SETTINGS);
  });

  it("reads the saved values and turns percents into ratios", () => {
    const read = readMediaSettings({ media: { barStyle: "wave", backdrop: false, backdropIntensity: 50, backdropSaturation: 999, outputSwitch: false } });
    expect(read).toEqual({ barStyle: "wave", backdrop: false, backdropIntensity: 0.5, backdropSaturation: 2.2, outputSwitch: false });
  });
});

describe("coverBackdrop", () => {
  it("tints the island only when on and something plays", () => {
    expect(coverBackdrop(DEFAULT_MEDIA_SETTINGS, true)).toEqual({ opacity: 0.3, saturation: 1.4 });
    expect(coverBackdrop(DEFAULT_MEDIA_SETTINGS, false)).toBeNull();
    expect(coverBackdrop({ ...DEFAULT_MEDIA_SETTINGS, backdrop: false }, true)).toBeNull();
  });
});
