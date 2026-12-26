import type { SettingsValues } from "../core/settings/types";
import { readShellSettings } from "../shell/shellSettings";

/** One line of the shortcut reference: the gesture or keys, and what it does now. */
export interface ShortcutLine {
  keys: string;
  action: string;
}

const CLICK_ACTION = { open: "ouvre l'île", playPause: "lecture / pause" } as const;
const MIDDLE_ACTION = { open: "ouvre l'île", playPause: "lecture / pause", none: "rien" } as const;

/** The shortcuts and gestures as the current settings make them behave. */
export function shortcutGuide(values: SettingsValues): ShortcutLine[] {
  const { behavior, tabs } = readShellSettings(values);
  const swipe = behavior.swipeAction === "dismiss" ? "fait disparaître l'île" : tabs.wheelSwitch ? "change d'onglet" : "rien";
  return [
    ...(behavior.openOnHover ? [{ keys: "Survol", action: "ouvre l'île" }] : []),
    { keys: "Clic sur l'île fermée", action: CLICK_ACTION[behavior.clickAction] },
    ...(behavior.clickAction === "playPause" ? [{ keys: "Double-clic", action: "ouvre l'île" }] : []),
    { keys: "Clic du milieu", action: MIDDLE_ACTION[behavior.middleClick] },
    { keys: "Molette sur l'île fermée", action: behavior.pillWheel === "volume" ? "règle le volume" : "rien" },
    { keys: "Clic droit", action: "menu rapide : lecture, muet, ne pas déranger, réglages" },
    { keys: "Balayage horizontal", action: swipe },
    ...(behavior.escapeCloses ? [{ keys: "Échap", action: "referme l'île (après un clic dessus)" }] : []),
    { keys: "Ctrl + V", action: "dépose sur l'étagère les fichiers copiés (après un clic sur l'île)" },
  ];
}

/** What is switched on right now, for the recap. */
export function statusLines(values: SettingsValues): string[] {
  const { behavior } = readShellSettings(values);
  return [
    `Ne pas déranger : ${behavior.doNotDisturb ? "activé" : "désactivé"}`,
    `Alertes rapides dans la pilule : ${behavior.hudPopups ? "affichées" : "masquées"}`,
  ];
}
