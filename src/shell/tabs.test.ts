import { describe, expect, it } from "vitest";
import type { IslandContent, Placement } from "./contents";
import {
  availableTabs,
  direction,
  hasInbox,
  normalizeTabOrder,
  openingPage,
  pageContents,
  resolvePage,
  showsTabBar,
  stepTab,
  tabCount,
  type TabSettings,
  dropTargetFor,
} from "./tabs";

const SETTINGS: TabSettings = {
  enabled: true,
  defaultTab: "last",
  mediaSlot: "replace",
  labels: "active",
  position: "top",
  arrows: true,
  wrap: true,
  wheelSwitch: true,
  showSystem: true,
  showDrop: true,
  showTimers: true,
  showNotes: true,
  showApps: true,
  showAssistants: true,
  showAgents: true,
  showInbox: true,
  order: ["lead", "system", "drop", "apps", "agents"],
};

const ALL_MODULES = { media: true, system: true, shelf: true, clipboard: true, shortcuts: true, agents: true, notifications: true };

const content = (id: string, tab: Placement, count?: number): IslandContent => ({
  id,
  priority: 0,
  badge: null,
  panel: null,
  panelHeight: 40,
  tab,
  count,
});

describe("availableTabs", () => {
  it("puts the overview first, then one tab per enabled module, in bar order", () => {
    expect(availableTabs([], ALL_MODULES, SETTINGS)).toEqual(["overview", "system", "drop", "apps", "agents"]);
  });

  it("lets the music take the overview's place while it plays", () => {
    expect(availableTabs([content("media", "media")], ALL_MODULES, SETTINGS)[0]).toBe("media");
  });

  it("keeps media as its own tab when asked", () => {
    const tabs = availableTabs([], ALL_MODULES, { ...SETTINGS, mediaSlot: "separate" });
    expect(tabs.slice(0, 2)).toEqual(["overview", "media"]);
  });

  it("hides the tabs of disabled modules and of tabs the user turned off", () => {
    expect(availableTabs([], { shelf: true, agents: true }, { ...SETTINGS, showAgents: false })).toEqual(["overview", "drop"]);
  });

  it("follows the order chosen by the user", () => {
    const order: TabSettings["order"] = ["agents", "lead", "drop", "system", "apps"];
    expect(availableTabs([], ALL_MODULES, { ...SETTINGS, order })).toEqual(["agents", "overview", "drop", "system", "apps"]);
  });

  it("completes a partial or odd saved order", () => {
    expect(normalizeTabOrder(["apps", "nope", "apps"])).toEqual(["apps", "lead", "system", "drop", "timers", "notes", "assistants", "agents"]);
    expect(normalizeTabOrder(null)).toEqual(["lead", "system", "drop", "timers", "notes", "apps", "assistants", "agents"]);
  });

  it("keeps a single page without tabs", () => {
    expect(availableTabs([], ALL_MODULES, { ...SETTINGS, enabled: false })).toEqual(["overview"]);
  });
});

describe("pages", () => {
  const contents = [content("clock", "overview"), content("shelf", "drop", 2), content("clipboard", "drop"), content("notifications", "notifications")];

  it("shows the contents of the page, or everything without tabs", () => {
    expect(pageContents(contents, "drop", SETTINGS).map((c) => c.id)).toEqual(["shelf", "clipboard"]);
    expect(pageContents(contents, "drop", { ...SETTINGS, enabled: false })).toHaveLength(4);
  });

  it("sums the counts of a tab", () => {
    expect(tabCount(contents, "drop")).toBe(2);
    expect(tabCount(contents, "overview")).toBe(0);
  });

  it("offers the bell only for an enabled notifications module", () => {
    expect(hasInbox(ALL_MODULES, SETTINGS)).toBe(true);
    expect(hasInbox({}, SETTINGS)).toBe(false);
    expect(hasInbox(ALL_MODULES, { ...SETTINGS, showInbox: false })).toBe(false);
  });
});

describe("opening and resolving", () => {
  const tabs = ["media", "system", "drop"] as const;

  it("falls back to the first tab when a page went away", () => {
    expect(resolvePage("overview", tabs, true)).toBe("media");
    expect(resolvePage("notifications", tabs, false)).toBe("media");
    expect(resolvePage("notifications", tabs, true)).toBe("notifications");
  });

  it("opens where the user left off, on the first tab, or on the top content", () => {
    expect(openingPage("last", tabs, true, "drop", undefined)).toBe("drop");
    expect(openingPage("first", tabs, true, "drop", undefined)).toBe("media");
    expect(openingPage("auto", tabs, true, "drop", content("n", "notifications"))).toBe("notifications");
  });
});

describe("stepping", () => {
  const tabs = ["overview", "system", "drop"] as const;

  it("wraps around the ends, or stops there", () => {
    expect(stepTab(tabs, "drop", 1, true)).toBe("overview");
    expect(stepTab(tabs, "overview", -1, true)).toBe("drop");
    expect(stepTab(tabs, "drop", 1, false)).toBe("drop");
  });

  it("leaves the notifications list from the ends of the bar", () => {
    expect(stepTab(tabs, "notifications", 1, true)).toBe("overview");
    expect(stepTab(tabs, "notifications", -1, true)).toBe("drop");
  });

  it("slides toward the target, the bell being at the right end", () => {
    expect(direction(tabs, "overview", "drop")).toBe(1);
    expect(direction(tabs, "drop", "notifications")).toBe(1);
    expect(direction(tabs, "notifications", "system")).toBe(-1);
  });

  it("shows the bar only when there is a choice", () => {
    expect(showsTabBar(["overview"], false)).toBe(false);
    expect(showsTabBar(["overview"], true)).toBe(true);
    expect(showsTabBar(tabs, false)).toBe(true);
  });
});

describe("dropTargetFor", () => {
  it("lets the apps take drops only on their own open page", () => {
    expect(dropTargetFor("apps", true, SETTINGS)).toBe("apps");
    expect(dropTargetFor("apps", false, SETTINGS)).toBe("shelf");
    expect(dropTargetFor("drop", true, SETTINGS)).toBe("shelf");
    expect(dropTargetFor("apps", true, { ...SETTINGS, enabled: false })).toBe("shelf");
  });
});
