import type { IslandMode } from "../core/types";

/** Gestures on the closed island (section "behavior" of the settings). */
export interface GestureSettings {
  clickAction: "open" | "playPause";
  middleClick: "playPause" | "open" | "none";
  pillWheel: "volume" | "none";
}

/** Horizontal travel (px) of a swipe that dismisses the island; a pause longer than the gap restarts it. */
export const SWIPE_DISMISS_PX = 160;
export const SWIPE_GAP_MS = 300;

/** Adds one wheel event to a horizontal swipe; `dismiss` once it has travelled far enough. */
export function swipeTravel(pendingPx: number, deltaX: number, deltaY: number): { dismiss: boolean; pendingPx: number } {
  if (Math.abs(deltaX) <= Math.abs(deltaY)) return { dismiss: false, pendingPx: 0 };
  const total = pendingPx + Math.abs(deltaX);
  return total >= SWIPE_DISMISS_PX ? { dismiss: true, pendingPx: 0 } : { dismiss: false, pendingPx: total };
}

export type Gesture = "click" | "doubleClick" | "middleClick";

/** What a gesture does. "island" = the usual click of the state machine (open / close). */
export type GestureAction = "island" | "playPause" | "none";

/** Wait this long after a click before playing/pausing, in case it is a double-click. */
export const DOUBLE_CLICK_MS = 260;
/** One wheel notch (100 px of scroll) = this many volume points. */
const VOLUME_STEP = 5;
const WHEEL_NOTCH_PX = 100;

const isOpen = (mode: IslandMode) => mode === "expanded";

/** The action of a gesture; an open island only reacts to plain clicks (to close it). */
export function gestureAction(gesture: Gesture, mode: IslandMode, s: GestureSettings): GestureAction {
  if (isOpen(mode)) return gesture === "click" ? "island" : "none";
  switch (gesture) {
    case "click":
      return s.clickAction === "open" ? "island" : "playPause";
    case "doubleClick":
      return s.clickAction === "playPause" ? "island" : "none";
    case "middleClick":
      return s.middleClick === "open" ? "island" : s.middleClick;
  }
}

/** True when a click must wait to see whether a second one follows. */
export function waitsForDoubleClick(mode: IslandMode, s: GestureSettings): boolean {
  return !isOpen(mode) && s.clickAction === "playPause";
}

/**
 * Wheel over the closed island: whole notches become volume steps (up = louder), the rest is
 * kept for the next event, so a touchpad's small deltas add up like a mouse wheel's.
 */
export function wheelVolume(pendingPx: number, deltaY: number): { delta: number; pendingPx: number } {
  const total = pendingPx + deltaY;
  const notches = Math.trunc(total / WHEEL_NOTCH_PX);
  return { delta: notches === 0 ? 0 : -notches * VOLUME_STEP, pendingPx: total - notches * WHEEL_NOTCH_PX };
}

export function wheelControlsVolume(mode: IslandMode, s: GestureSettings): boolean {
  return !isOpen(mode) && s.pillWheel === "volume";
}
