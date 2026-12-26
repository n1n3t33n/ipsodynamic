import { useEffect, useMemo, useState } from "react";
import { useSettingsValues } from "../../shell/useSettings";
import type { MediaState } from "../media/types";
import { getLyrics } from "./ipc";
import { readLyricsSettings, trackKey } from "./lyrics";
import type { LyricsSettings, LyricsStatus } from "./types";

/** Controller: the lyrics settings, kept in sync with the settings window. */
export function useLyricsSettings(): LyricsSettings {
  const values = useSettingsValues();
  return useMemo(() => readLyricsSettings(values), [values]);
}

interface Lookup {
  key: string;
  status: LyricsStatus;
}

/** Controller: looks the lyrics up once per track; a late answer for an old track is dropped. */
export function useLyrics(state: MediaState | null, enabled: boolean): LyricsStatus | null {
  const key = state && enabled ? trackKey(state) : null;
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const title = state?.title ?? "";
  const artist = state?.artist ?? "";
  const durationMs = state?.durationMs ?? 0;

  useEffect(() => {
    if (key === null) return;
    let live = true;
    setLookup({ key, status: { kind: "loading" } });
    getLyrics(title, artist, durationMs)
      .then((lyrics) => live && setLookup({ key, status: { kind: "ready", lyrics } }))
      .catch((e) => {
        console.error("[lyrics] lookup failed", e);
        if (live) setLookup({ key, status: { kind: "error" } });
      });
    return () => {
      live = false;
    };
    // The key already changes with title, artist and duration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (key === null) return null;
  return lookup?.key === key ? lookup.status : { kind: "loading" };
}
