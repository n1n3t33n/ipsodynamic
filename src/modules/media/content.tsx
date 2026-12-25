import type { IslandContent } from "../../shell/contents";
import { MEDIA_PANEL_HEIGHT, MediaBadge, MediaPanel } from "./MediaViews";
import { mediaPriority } from "./progress";
import { useArtworkTint } from "./useArtworkTint";
import { useMedia } from "./useMedia";

/** The media module's contribution to the island, or null when nothing plays. */
export function useMediaContent(): IslandContent | null {
  const { state, now, control } = useMedia();
  useArtworkTint(state?.artwork ?? null);
  if (!state) return null;
  return {
    id: "media",
    priority: mediaPriority(state),
    badge: <MediaBadge state={state} />,
    panel: <MediaPanel state={state} now={now} onControl={control} />,
    panelHeight: MEDIA_PANEL_HEIGHT,
    tab: "media",
  };
}
