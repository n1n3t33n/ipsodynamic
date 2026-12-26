import { describe, expect, it } from "vitest";
import { gestureAction, swipeTravel, waitsForDoubleClick, wheelControlsVolume, wheelVolume, type GestureSettings } from "./gestures";

const DEFAULTS: GestureSettings = { clickAction: "open", middleClick: "playPause", pillWheel: "volume" };
const PLAY_ON_CLICK: GestureSettings = { ...DEFAULTS, clickAction: "playPause" };

describe("gestures on the closed island", () => {
  it("opens on click by default and plays/pauses on middle click", () => {
    expect(gestureAction("click", "compact", DEFAULTS)).toBe("island");
    expect(gestureAction("middleClick", "hover", DEFAULTS)).toBe("playPause");
    expect(gestureAction("doubleClick", "compact", DEFAULTS)).toBe("none");
    expect(waitsForDoubleClick("compact", DEFAULTS)).toBe(false);
  });

  it("can play/pause on click and open on double-click", () => {
    expect(gestureAction("click", "hover", PLAY_ON_CLICK)).toBe("playPause");
    expect(gestureAction("doubleClick", "hover", PLAY_ON_CLICK)).toBe("island");
    expect(waitsForDoubleClick("hover", PLAY_ON_CLICK)).toBe(true);
  });

  it("follows the middle-click choice", () => {
    expect(gestureAction("middleClick", "compact", { ...DEFAULTS, middleClick: "open" })).toBe("island");
    expect(gestureAction("middleClick", "compact", { ...DEFAULTS, middleClick: "none" })).toBe("none");
  });

  it("lets an open island only close on click", () => {
    expect(gestureAction("click", "expanded", PLAY_ON_CLICK)).toBe("island");
    expect(gestureAction("middleClick", "expanded", DEFAULTS)).toBe("none");
    expect(waitsForDoubleClick("expanded", PLAY_ON_CLICK)).toBe(false);
    expect(wheelControlsVolume("expanded", DEFAULTS)).toBe(false);
    expect(wheelControlsVolume("compact", { ...DEFAULTS, pillWheel: "none" })).toBe(false);
  });
});

describe("wheel volume", () => {
  it("turns whole notches into steps, up = louder", () => {
    expect(wheelVolume(0, -100)).toEqual({ delta: 5, pendingPx: 0 });
    expect(wheelVolume(0, 200)).toEqual({ delta: -10, pendingPx: 0 });
  });

  it("adds up small touchpad deltas", () => {
    const first = wheelVolume(0, -60);
    expect(first).toEqual({ delta: 0, pendingPx: -60 });
    expect(wheelVolume(first.pendingPx, -50)).toEqual({ delta: 5, pendingPx: -10 });
  });
});

describe("swipeTravel", () => {
  it("dismisses after a long horizontal swipe", () => {
    const first = swipeTravel(0, 90, 4);
    expect(first).toEqual({ dismiss: false, pendingPx: 90 });
    expect(swipeTravel(first.pendingPx, -80, 0).dismiss).toBe(true);
  });

  it("ignores vertical scrolling", () => {
    expect(swipeTravel(120, 10, 40)).toEqual({ dismiss: false, pendingPx: 0 });
  });
});
