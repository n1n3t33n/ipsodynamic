import type { IslandContent } from "../../shell/contents";
import { APPS_PRIORITY, appsPanelHeight } from "./apps";
import { AppsPanel } from "./AppsViews";
import { useAppsLayout } from "./settings";
import { useApps } from "./useApps";

/** The pinned apps' contribution: a grid at the bottom of the island, no badge.
 *  Shown whenever the module is on, even with no tile (the "Ajouter" view stays reachable). */
export function useShortcutsContent(): IslandContent | null {
  const apps = useApps();
  const layout = useAppsLayout();
  if (!apps.state.active) return null;
  return {
    id: "shortcuts",
    priority: APPS_PRIORITY,
    badge: null,
    panel: <AppsPanel apps={apps} layout={layout} />,
    panelHeight: appsPanelHeight(apps.state.apps.length, apps.view, layout),
    tab: "apps",
  };
}
