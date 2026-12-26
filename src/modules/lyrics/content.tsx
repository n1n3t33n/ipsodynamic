import type { IslandContent } from "../../shell/contents";
import { mediaPriority } from "../media/progress";
import { useMedia } from "../media/useMedia";
import { openLyricsSearch } from "./ipc";
import { lyricsView, lyricsViewHeight } from "./lyrics";
import { LyricsPanel } from "./LyricsViews";
import { useLyrics, useLyricsSettings } from "./useLyrics";

const searchOnGenius = (title: string, artist: string) => {
  openLyricsSearch(title, artist).catch((e) => console.error("[lyrics] cannot open the search", e));
};

/** Just below the player on the media page. */
const BELOW_PLAYER = 0.5;

/** Lyrics of the track playing, on the media page; null when off, nothing plays or none exist. */
export function useLyricsContent(): IslandContent | null {
  const { state } = useMedia();
  const settings = useLyricsSettings();
  const status = useLyrics(state, settings.enabled);
  if (!state || !status) return null;
  const view = lyricsView(status, settings);
  if (!view) return null;
  return {
    id: "lyrics",
    priority: mediaPriority(state) - BELOW_PLAYER,
    badge: null,
    panel: <LyricsPanel view={view} state={state} settings={settings} onSearch={() => searchOnGenius(state.title, state.artist)} />,
    panelHeight: lyricsViewHeight(view, settings),
    tab: "media",
  };
}
