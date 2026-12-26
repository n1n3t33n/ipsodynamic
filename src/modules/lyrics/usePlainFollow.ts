import { useEffect, type RefObject } from "react";
import { currentPositionMs, progressRatio } from "../media/progress";
import type { MediaState } from "../media/types";

/** Unsynced lyrics move on this often: slow enough to read, smooth enough to follow. */
const FOLLOW_EVERY_MS = 1000;

/**
 * Where an unsynced text should be scrolled to: the part matching the track's progress sits in
 * the middle of the box (clamped to the text). Pure, for the tests.
 */
export function followOffset(ratio: number, contentPx: number, boxPx: number): number {
  const max = Math.max(0, contentPx - boxPx);
  return Math.round(Math.min(max, Math.max(0, ratio * contentPx - boxPx / 2)));
}

/** Controller: unsynced lyrics glide along with the track, so nobody has to scroll them. */
export function usePlainFollow(box: RefObject<HTMLElement | null>, state: MediaState): void {
  useEffect(() => {
    const follow = (smooth: boolean) => {
      const el = box.current;
      if (!el || state.durationMs <= 0) return;
      const ratio = progressRatio(currentPositionMs(state, Date.now()), state.durationMs);
      el.scrollTo({ top: followOffset(ratio, el.scrollHeight, el.clientHeight), behavior: smooth ? "smooth" : "auto" });
    };
    follow(false);
    if (state.status !== "playing") return;
    const timer = window.setInterval(() => follow(true), FOLLOW_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [box, state]);
}
