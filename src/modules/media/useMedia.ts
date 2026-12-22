import { useCallback, useEffect, useState } from "react";
import { controlMedia, getMediaState, onMediaState } from "./ipc";
import type { MediaAction, MediaState } from "./types";

const TICK_MS = 1000;

/** Controller: mirrors the Rust media state, keeps a clock while playing, sends actions. */
export function useMedia() {
  const [state, setState] = useState<MediaState | null>(null);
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

  const playing = state?.status === "playing";
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, [playing]);

  const control = useCallback((action: MediaAction) => {
    controlMedia(action).catch((e) => console.error(`[media] ${action} failed`, e));
  }, []);

  return { state, now, control };
}
