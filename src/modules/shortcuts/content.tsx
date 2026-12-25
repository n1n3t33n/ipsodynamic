import type { IslandContent } from "../../shell/contents";
import { SHORTCUTS_PRIORITY, shortcutsPanelHeight } from "./shortcuts";
import { ShortcutsPanel } from "./ShortcutsViews";
import { useShortcuts } from "./useShortcuts";

/** The shortcuts module's contribution: a toolbox panel at the bottom, no badge.
 *  Shown whenever the module is on, even with no project (the tool buttons stay useful). */
export function useShortcutsContent(): IslandContent | null {
  const { state, opened, error, open } = useShortcuts();
  if (!state.active) return null;
  return {
    id: "shortcuts",
    priority: SHORTCUTS_PRIORITY,
    badge: null,
    panel: <ShortcutsPanel projects={state.projects} opened={opened} error={error} onOpen={open} />,
    panelHeight: shortcutsPanelHeight(state.projects.length),
    tab: "apps",
  };
}
