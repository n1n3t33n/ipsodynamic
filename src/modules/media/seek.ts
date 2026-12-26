import type { MediaState } from "./types";

/** A position the user asked for, before the player confirms it. */
export interface PendingSeek {
  positionMs: number;
  /** When it was asked (Unix ms). */
  atMs: number;
}

/** Players report their new position late: the asked one is shown for at most this long. */
export const SEEK_HOLD_MS = 1500;
/** Arrow keys on the bar move by this much; Page Up / Down by four times as much. */
export const SEEK_KEY_STEP_MS = 5000;

/**
 * The state as the user should see it: the asked position while the player has not
 * reported a newer one, the player's report otherwise.
 */
export function withPendingSeek(state: MediaState, pending: PendingSeek | null, nowMs: number): MediaState {
  if (!pending || nowMs - pending.atMs > SEEK_HOLD_MS || state.positionAtMs > pending.atMs) return state;
  return { ...state, positionMs: pending.positionMs, positionAtMs: pending.atMs };
}

/** Pointer x on the bar → share of the track, from 0 to 1. */
export function ratioAt(clientX: number, left: number, width: number): number {
  if (width <= 0) return 0;
  return Math.min(1, Math.max(0, (clientX - left) / width));
}

/** Share of the track → position, rounded to the millisecond. */
export function positionAt(ratio: number, durationMs: number): number {
  return Math.round(Math.min(1, Math.max(0, ratio)) * Math.max(0, durationMs));
}

/** Position after a key press on the bar, or null for a key the bar ignores. */
export function keyedPosition(key: string, positionMs: number, durationMs: number): number | null {
  const clamp = (ms: number) => Math.min(durationMs, Math.max(0, ms));
  switch (key) {
    case "ArrowRight":
    case "ArrowUp":
      return clamp(positionMs + SEEK_KEY_STEP_MS);
    case "ArrowLeft":
    case "ArrowDown":
      return clamp(positionMs - SEEK_KEY_STEP_MS);
    case "PageUp":
      return clamp(positionMs + 4 * SEEK_KEY_STEP_MS);
    case "PageDown":
      return clamp(positionMs - 4 * SEEK_KEY_STEP_MS);
    case "Home":
      return 0;
    case "End":
      return durationMs;
    default:
      return null;
  }
}
