import type { IslandContent } from "../../shell/contents";
import { CLOCK_PANEL_HEIGHT, CLOCK_PRIORITY } from "./clock";
import { ClockBadge, ClockPanel } from "./ClockViews";
import { useClock } from "./useClock";

/** The overview's clock; its time also fills the closed island when nothing else shows. */
export function useClockContent(): IslandContent {
  const now = useClock();
  return {
    id: "clock",
    priority: CLOCK_PRIORITY,
    badge: <ClockBadge now={now} />,
    panel: <ClockPanel now={now} />,
    panelHeight: CLOCK_PANEL_HEIGHT,
    tab: "overview",
    pill: "time",
    narrow: true,
  };
}
