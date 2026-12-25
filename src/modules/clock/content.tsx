import type { IslandContent } from "../../shell/contents";
import { CLOCK_PANEL_HEIGHT, CLOCK_PRIORITY } from "./clock";
import { ClockPanel } from "./ClockViews";
import { useClock } from "./useClock";

/** The overview's clock: always there, never in the compact island. */
export function useClockContent(): IslandContent {
  const now = useClock();
  return {
    id: "clock",
    priority: CLOCK_PRIORITY,
    badge: null,
    panel: <ClockPanel now={now} />,
    panelHeight: CLOCK_PANEL_HEIGHT,
    tab: "overview",
  };
}
