import type { IslandContent, Placement, TabId } from "./contents";
import type { DropTarget } from "../core/ipc";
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
  showTimers: boolean;
  showNotes: boolean;
  showApps: boolean;
  showAssistants: boolean;
  showAgents: boolean;
  showInbox: boolean;
  /** Bar order; "lead" is the first slot (overview / media). */
  order: OrderItem[];
}

/** Modules behind each tab: a tab exists only while one of them is enabled. */
const TAB_MODULES: Record<TabId, readonly string[]> = {
  overview: [],
  media: ["media"],
  system: ["system"],
  drop: ["shelf", "clipboard"],
  timers: ["timers"],
  notes: ["notes"],
  apps: ["shortcuts"],
  assistants: ["assistants"],
  agents: ["agents"],
};
const INBOX_MODULE = "notifications";

/** Tabs besides the first slot, with the setting that can hide each. */
const OPTIONAL_TABS = {
  system: "showSystem",
  drop: "showDrop",
  timers: "showTimers",
  notes: "showNotes",
  apps: "showApps",
  assistants: "showAssistants",
  agents: "showAgents",
} as const satisfies Partial<Record<TabId, keyof TabSettings>>;

/** Items the user can reorder: the first slot ("lead") and the optional tabs. */
export const DEFAULT_TAB_ORDER = ["lead", "system", "drop", "timers", "notes", "apps", "assistants", "agents"] as const;
export type OrderItem = (typeof DEFAULT_TAB_ORDER)[number];

const isOrderItem = (v: unknown): v is OrderItem => (DEFAULT_TAB_ORDER as readonly unknown[]).includes(v);

/** Saved order completed like in Rust: known items once, the missing ones appended. */
export function normalizeTabOrder(value: unknown): OrderItem[] {
  const given = [...new Set(Array.isArray(value) ? value.filter(isOrderItem) : [])];
  return [...given, ...DEFAULT_TAB_ORDER.filter((item) => !given.includes(item))];
}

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
  return normalizeTabOrder(settings.order).flatMap((item): TabId[] => {
    if (item === "lead") return leading;
    return settings[OPTIONAL_TABS[item]] === true && hasModule(item, modules) ? [item] : [];
  });
}

/** The bell of the bar: shown while the notifications module is on and the user keeps it. */
export function hasInbox(modules: EnabledModules, settings: TabSettings): boolean {
  return settings.enabled && settings.showInbox && modules[INBOX_MODULE] === true;
}

/** Dropped files pin apps only while the apps page is shown on its own; the shelf takes them otherwise. */
export function dropTargetFor(page: Placement, expanded: boolean, settings: TabSettings): DropTarget {
  return expanded && settings.enabled && page === "apps" ? "apps" : "shelf";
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
