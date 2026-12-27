import type { IslandContent } from "../../shell/contents";
import { ALERT_PRIORITY } from "./alerts";
import { mixerApps, systemLayout } from "./layout";
import { useSystemSettings } from "./settings";
import { hasAnyStatus, OSD_PRIORITY, STATUS_PRIORITY } from "./status";
import { devicesInUse } from "./privacy";
import { PrivacyDots, SystemAlertBadge, SystemOsd, SystemPanel } from "./SystemViews";
import { useSystem } from "./useSystem";

/** The system module's contribution: its tab, sized to what it shows, plus the OSD badge. */
export function useSystemContent(islandWidth: number): IslandContent | null {
  const settings = useSystemSettings();
  const system = useSystem(settings);
  if (!hasAnyStatus(system.state)) return null;
  const mixerCount = mixerApps(system.apps, settings.mixerSilent).length;
  const counts = { mixer: mixerCount, outputs: system.outputs.length };
  const layout = systemLayout(system.state, settings, system.view, counts, islandWidth);
  if (layout.height === 0) return null;
  return {
    id: "system",
    priority: system.osd ? OSD_PRIORITY : system.alert ? ALERT_PRIORITY : STATUS_PRIORITY,
    badge: system.osd ? <SystemOsd osd={system.osd} /> : system.alert ? <SystemAlertBadge alert={system.alert} /> : null,
    panel: <SystemPanel system={system} layout={layout} settings={settings} mixerCount={mixerCount} />,
    panelHeight: layout.height,
    tab: "system",
    pill: "system",
    signal: system.alert?.kind === "lowBattery" ? "alert" : undefined,
    indicator: devicesInUse(system.state).length > 0 ? <PrivacyDots state={system.state} /> : null,
  };
}
