import type { IslandContent } from "../../shell/contents";
import { hasAnyStatus, OSD_PRIORITY, STATUS_PRIORITY } from "./status";
import { SYSTEM_PANEL_HEIGHT, SystemOsd, SystemPanel } from "./SystemViews";
import { useSystem } from "./useSystem";

/** The system module's contribution: a status row, plus a badge only while an OSD is shown. */
export function useSystemContent(): IslandContent | null {
  const { state, osd, control } = useSystem();
  if (!hasAnyStatus(state)) return null;
  return {
    id: "system",
    priority: osd ? OSD_PRIORITY : STATUS_PRIORITY,
    badge: osd ? <SystemOsd osd={osd} /> : null,
    panel: <SystemPanel state={state} onControl={control} />,
    panelHeight: SYSTEM_PANEL_HEIGHT,
    tab: "system",
    pill: "system",
  };
}
