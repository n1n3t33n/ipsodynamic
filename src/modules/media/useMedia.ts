import { useCallback, useEffect, useMemo, useState } from "react";
import { controlMedia, getMediaState, onMediaState } from "./ipc";
import { SEEK_HOLD_MS, withPendingSeek } from "./seek";
import { setPendingSeek, usePendingSeek } from "./seekStore";
import type { MediaAction, MediaState } from "./types";

const TICK_MS = 1000;

const describe = (action: MediaAction) => (typeof action === "string" ? action : "seek");

/**
 * Controller: mirrors the Rust media state, keeps a clock while playing, sends actions.
 * A position asked from the bar shows at once, until the player reports it.
 */
export function useMedia() {
  const [reported, setState] = useState<MediaState | null>(null);
  const pending = usePendingSeek();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let live = true;
    const unlisten = onMediaState((next) => live && setState(next));
    getMediaState()
      .then((initial) => live && setState(initial))
      .catch((e) => console.error("[media] cannot load state", e));
    return () => {
      live = false;
      unlisten.then((stop) => stop()).catch((e) => console.error("[media] unlisten failed", e));
    };
  }, []);

  // When the hold ends, read the player's position again (even while paused).
  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => setNow(Date.now()), SEEK_HOLD_MS + 20);
    return () => window.clearTimeout(timer);
  }, [pending]);

  const state = useMemo(() => (reported ? withPendingSeek(reported, pending, now) : null), [reported, pending, now]);
  const playing = state?.status === "playing";
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, [playing]);

  const control = useCallback((action: MediaAction) => {
    controlMedia(action).catch((e) => console.error(`[media] ${describe(action)} failed`, e));
  }, []);

  const seek = useCallback(
    (positionMs: number) => {
      const atMs = Date.now();
      setPendingSeek({ positionMs, atMs });
      setNow(atMs);
      control({ seek: positionMs });
    },
    [control],
  );

  return { state, now, control, seek };
}
