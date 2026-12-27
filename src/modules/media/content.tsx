import type { IslandContent } from "../../shell/contents";
import { MEDIA_PANEL_HEIGHT, MediaBadge, MediaPanel } from "./MediaViews";
import { mediaPriority } from "./progress";
import { useArtworkTint } from "./useArtworkTint";
import { useMediaSettings } from "./settings";
import { useMedia } from "./useMedia";

/** The media module's contribution to the island, or null when nothing plays. */
/** `bars`: animated bars beside the title while a track plays. */
/** `systemOn`: the system module runs, so the audio outputs can be switched. */
export function useMediaContent({ bars, systemOn }: { bars: boolean; systemOn: boolean }): IslandContent | null {
  const { state, now, control, seek } = useMedia();
  const settings = useMediaSettings();
  useArtworkTint(state?.artwork ?? null);
  if (!state) return null;
  return {
    id: "media",
    priority: mediaPriority(state),
    badge: <MediaBadge state={state} bars={bars && state.status === "playing"} />,
    panel: <MediaPanel state={state} now={now} onControl={control} onSeek={seek} barStyle={settings.barStyle} outputSwitch={systemOn && settings.outputSwitch} />,
    panelHeight: MEDIA_PANEL_HEIGHT,
    tab: "media",
    pill: "media",
    signal: state.status === "playing" ? "music" : undefined,
  };
}
