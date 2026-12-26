import { badgeContent, type IslandContent, type PillItem } from "./contents";

/** What the closed island may show (section "compact" of the settings). */
export interface PillSettings {
  showTime: boolean;
  showMedia: boolean;
  showVisualizer: boolean;
  showNotifications: boolean;
  showSystem: boolean;
  showTimers: boolean;
  showAgents: boolean;
  /** Camera and microphone dots at the edge of the closed island. */
  showPrivacy: boolean;
}

const SHOW_KEY: Record<PillItem, keyof PillSettings> = {
  time: "showTime",
  media: "showMedia",
  notifications: "showNotifications",
  system: "showSystem",
  timers: "showTimers",
  agents: "showAgents",
};

/** Untagged contents (e.g. the drop hint while a file is dragged) are always allowed. */
function pillAllows(content: IslandContent, settings: PillSettings): boolean {
  return content.pill === undefined || settings[SHOW_KEY[content.pill]];
}

/** Brief pop-ups of the closed island: hardware changes and new notifications. */
const POPUPS: readonly PillItem[] = ["system", "notifications"];

/** Which badges are silenced: pop-ups when they are off or "do not disturb" is on. */
export function mutedItems(behavior: { hudPopups: boolean; doNotDisturb: boolean }): readonly PillItem[] {
  return behavior.hudPopups && !behavior.doNotDisturb ? [] : POPUPS;
}

/** The content the closed island shows: the most important allowed one that has a badge. */
export function pillContent(ordered: readonly IslandContent[], settings: PillSettings, muted: readonly PillItem[] = []): IslandContent | undefined {
  return badgeContent(ordered.filter((c) => pillAllows(c, settings) && !(c.pill !== undefined && muted.includes(c.pill))));
}

/** Marks kept at the closed island's edge whatever its badge (camera, microphone in use). */
export function pillIndicators(contents: readonly IslandContent[], settings: PillSettings): IslandContent[] {
  return settings.showPrivacy ? contents.filter((c) => c.indicator != null) : [];
}

/** A pill that only shows a short badge (the time) keeps the resting width. */
export function widensPill(content: IslandContent | undefined): boolean {
  return content !== undefined && content.narrow !== true;
}
