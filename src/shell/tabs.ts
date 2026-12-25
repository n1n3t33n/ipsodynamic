import type { IslandContent, Placement, TabId } from "./contents";
import type { EnabledModules } from "./useEnabledModules";

/** Tab logic of the open island (pure: no React). Labels and icons live in the view. */

/** Height of the tab bar plus its gap to the panels, in px. */
export const TAB_BAR_PX = 40;

export type DefaultTab = "last" | "first" | "auto";
export type MediaSlot = "replace" | "separate";

export interface TabSettings {
  enabled: boolean;
  defaultTab: DefaultTab;
  mediaSlot: MediaSlot;
  labels: "icons" | "active" | "all";
  position: "top" | "bottom";
  arrows: boolean;
  wrap: boolean;
  wheelSwitch: boolean;
  showSystem: boolean;
  showDrop: boolean;
  showApps: boolean;
  showAgents: boolean;
  showInbox: boolean;
}

/** Modules behind each tab: a tab exists only while one of them is enabled. */
const TAB_MODULES: Record<TabId, readonly string[]> = {
  overview: [],
  media: ["media"],
  system: ["system"],
  drop: ["shelf", "clipboard"],
  apps: ["shortcuts"],
  agents: ["agents"],
};
const INBOX_MODULE = "notifications";

/** Tabs after the first slot, in bar order, with the setting that can hide each. */
const OPTIONAL_TABS: readonly (readonly [TabId, keyof TabSettings])[] = [
  ["system", "showSystem"],
  ["drop", "showDrop"],
  ["apps", "showApps"],
  ["agents", "showAgents"],
];

const hasModule = (tab: TabId, modules: EnabledModules) => TAB_MODULES[tab].some((id) => modules[id] === true);

/** First slot: the music takes the overview's place while it plays, unless kept separate. */
function leadingTabs(contents: readonly IslandContent[], modules: EnabledModules, settings: TabSettings): TabId[] {
  if (settings.mediaSlot === "separate" && hasModule("media", modules)) return ["overview", "media"];
  return [contents.some((c) => c.tab === "media") ? "media" : "overview"];
}

/** The tabs of the bar, in order. Without tabs, the first slot is the single page. */
export function availableTabs(contents: readonly IslandContent[], modules: EnabledModules, settings: TabSettings): TabId[] {
  const leading = leadingTabs(contents, modules, settings);
  if (!settings.enabled) return leading.slice(0, 1);
  const optional = OPTIONAL_TABS.filter(([tab, key]) => settings[key] === true && hasModule(tab, modules)).map(([tab]) => tab);
  return [...leading, ...optional];
}

/** The bell of the bar: shown while the notifications module is on and the user keeps it. */
export function hasInbox(modules: EnabledModules, settings: TabSettings): boolean {
  return settings.enabled && settings.showInbox && modules[INBOX_MODULE] === true;
}

/** Contents of a page. Without tabs, everything is stacked on the single page. */
export function pageContents(contents: readonly IslandContent[], page: Placement, settings: TabSettings): IslandContent[] {
  return settings.enabled ? contents.filter((c) => c.tab === page) : [...contents];
}

/** Badge of a tab: the sum of its contents' counts (0 = no badge). */
export function tabCount(contents: readonly IslandContent[], tab: Placement): number {
  return contents.reduce((sum, c) => sum + (c.tab === tab ? (c.count ?? 0) : 0), 0);
}

/** A page that can be shown right now, or the first tab when it went away. */
export function resolvePage(page: Placement | null, available: readonly TabId[], inbox: boolean): Placement {
  if (page === "notifications" && inbox) return page;
  return page !== null && page !== "notifications" && available.includes(page) ? page : (available[0] ?? "overview");
}

/**
 * Page shown when the island opens. "last": where the user left off (the first slot follows
 * the music); "first": the first tab; "auto": the page of the most important content.
 */
export function openingPage(
  policy: DefaultTab,
  available: readonly TabId[],
  inbox: boolean,
  last: Placement | null,
  top: IslandContent | undefined,
): Placement {
  const wanted = policy === "first" ? null : policy === "last" ? last : (top?.tab ?? null);
  return resolvePage(wanted, available, inbox);
}

/** Next or previous tab. From the notifications list, the arrows start over from the ends. */
export function stepTab(available: readonly TabId[], current: Placement, delta: number, wrap: boolean): TabId {
  const count = available.length;
  if (count === 0) return "overview";
  const index = current === "notifications" ? (delta > 0 ? -1 : count) : available.indexOf(current);
  const target = index + Math.sign(delta);
  const next = wrap ? (target + count) % count : Math.min(count - 1, Math.max(0, target));
  return available[next] ?? available[0];
}

/** +1 when moving right in the bar, -1 left: drives the slide direction. The bell sits at the right end. */
export function direction(available: readonly TabId[], from: Placement, to: Placement): number {
  const position = (page: Placement) => (page === "notifications" ? available.length : available.indexOf(page));
  return Math.sign(position(to) - position(from));
}

/** The bar shows when there is a choice: several tabs, or a tab and the bell. */
export function showsTabBar(available: readonly TabId[], inbox: boolean): boolean {
  return available.length > 1 || (available.length === 1 && inbox);
}
