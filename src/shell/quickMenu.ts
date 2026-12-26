import { Menu } from "@tauri-apps/api/menu";
import { invoke } from "@tauri-apps/api/core";
import { setSetting } from "../core/settings/ipc";

/** What the right-click menu of the island can reach; the app wires each entry. */
export interface QuickMenuActions {
  playPause: () => void;
  toggleMute: () => void;
  openSettings: () => void;
}

export const hideIsland = () => invoke<void>("hide_island");

const report = (what: string) => (e: unknown) => console.error(`[menu] ${what} failed`, e);

/** Native menu at the cursor: play/pause, mute, do not disturb, settings, hide. */
export async function openQuickMenu(doNotDisturb: boolean, actions: QuickMenuActions): Promise<void> {
  const menu = await Menu.new({
    items: [
      { id: "play", text: "Lecture / pause", action: actions.playPause },
      { id: "mute", text: "Couper / rétablir le son", action: actions.toggleMute },
      {
        id: "dnd",
        text: "Ne pas déranger",
        checked: doNotDisturb,
        action: () => {
          setSetting("behavior", "doNotDisturb", !doNotDisturb).catch(report("do not disturb"));
        },
      },
      { item: "Separator" },
      { id: "settings", text: "Réglages…", action: actions.openSettings },
      { id: "hide", text: "Masquer l'île", action: () => void hideIsland().catch(report("hide")) },
    ],
  });
  await menu.popup();
}
