import { useEffect, useState } from "react";
import { currentPositionMs } from "../media/progress";
import type { MediaState } from "../media/types";
import { lineIndexAt, msUntilNextLine } from "./lyrics";
import type { LyricLine } from "./types";

/** Wake a hair after the line starts, so rounding never shows the previous one. */
const WAKE_MARGIN_MS = 8;
const MIN_WAIT_MS = 16;

/**
 * Controller: the line being sung. Instead of ticking, it sleeps until the next line starts,
 * and only while the panel is open (it lives in the panel). `offsetMs` > 0 = earlier lines.
 */
export function useLyricIndex(lines: readonly LyricLine[], state: MediaState, offsetMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  const position = currentPositionMs(state, now) + offsetMs;
  const index = lineIndexAt(lines, position);
  const playing = state.status === "playing";

  useEffect(() => {
    if (!playing) return;
    const wait = msUntilNextLine(lines, position);
    if (wait === null) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(MIN_WAIT_MS, wait + WAKE_MARGIN_MS));
    return () => window.clearTimeout(timer);
  }, [lines, position, playing]);

  // A new state (seek, pause, next poll) must be read against the current time.
  useEffect(() => setNow(Date.now()), [state]);

  return index;
}
