import { useCallback, useEffect, useRef, useState, type WheelEvent } from "react";
import { setDropTarget } from "../core/ipc";
import type { IslandMode } from "../core/types";
import type { IslandContent, Placement, TabId } from "./contents";
import { availableTabs, direction, dropTargetFor, hasInbox, openingPage, resolvePage, showsTabBar, stepTab, tabCount, type TabSettings } from "./tabs";
import type { EnabledModules } from "./useEnabledModules";

/** One wheel gesture = one tab: further notches are ignored for this long. */
const WHEEL_COOLDOWN_MS = 280;
/** A horizontal swipe must be this strong (px of delta) to count, so a vertical scroll never does. */
const SWIPE_MIN_DELTA = 14;

/** Controller of the open island's tabs and of the notifications list opened from the bell. */
export function useTabs(
  contents: readonly IslandContent[],
  modules: EnabledModules,
  settings: TabSettings,
  mode: IslandMode,
  top: IslandContent | undefined,
) {
  const available = availableTabs(contents, modules, settings);
  const inbox = hasInbox(modules, settings);
  const [chosen, setChosen] = useState<Placement | null>(null);
  const [slide, setSlide] = useState(0);
  const [last, setLast] = useState<Placement | null>(null);
  const [wasExpanded, setWasExpanded] = useState(false);
  const lastWheel = useRef(0);

  // Choose the opening page while rendering the opening frame, so the old page never flashes.
  const expanded = mode === "expanded";
  if (expanded !== wasExpanded) {
    setWasExpanded(expanded);
    if (expanded) {
      setSlide(0);
      setChosen(openingPage(settings.defaultTab, available, inbox, last, top));
    }
  }

  // A page that went away (module turned off, music stopped) falls back to the first tab.
  const current = resolvePage(chosen, available, inbox);

  // Files dropped while the apps page is open pin apps instead of landing on the shelf.
  const dropTarget = dropTargetFor(current, expanded, settings);
  useEffect(() => {
    setDropTarget(dropTarget).catch((e) => console.error("[tabs] cannot route the drops", e));
  }, [dropTarget]);

  const go = useCallback((page: Placement, slideTo: number) => {
    setSlide(slideTo);
    setChosen(page);
    setLast(page);
  }, []);

  const select = useCallback((tab: TabId) => go(tab, direction(available, current, tab)), [go, available, current]);

  /** The bell: opens the notifications list, or goes back to the last tab. */
  const toggleInbox = useCallback(() => {
    if (current !== "notifications") return go("notifications", direction(available, current, "notifications"));
    const back = resolvePage(last === "notifications" ? null : last, available, false);
    go(back, direction(available, current, back));
  }, [go, available, current, last]);

  /** Arrows and wheel: one tab at a time, sliding the way the user pushed. */
  const step = useCallback(
    (delta: number) => {
      const next = stepTab(available, current, delta, settings.wrap);
      if (next !== current) go(next, Math.sign(delta));
    },
    [go, available, current, settings.wrap],
  );

  const wheelStep = useCallback(
    (delta: number) => {
      const now = Date.now();
      if (now - lastWheel.current < WHEEL_COOLDOWN_MS) return;
      lastWheel.current = now;
      step(delta);
    },
    [step],
  );

  /** On the bar: vertical or horizontal wheel moves between tabs. */
  const onBarWheel = useCallback(
    (event: WheelEvent) => {
      if (!settings.wheelSwitch) return;
      const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      if (delta !== 0) wheelStep(delta);
    },
    [settings.wheelSwitch, wheelStep],
  );

  /** On the panels: only a clear horizontal swipe switches; vertical scrolling stays a scroll. */
  const onPanelWheel = useCallback(
    (event: WheelEvent) => {
      if (!settings.wheelSwitch) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY) && Math.abs(event.deltaX) >= SWIPE_MIN_DELTA) wheelStep(event.deltaX);
    },
    [settings.wheelSwitch, wheelStep],
  );

  /** Badge per tab, and whether a new notification is waiting behind the bell. */
  const counts = Object.fromEntries(available.map((tab) => [tab, tabCount(contents, tab)])) as Partial<Record<TabId, number>>;
  const inboxAlert = contents.some((c) => c.tab === "notifications" && c.badge !== null);

  return {
    available,
    counts,
    inbox,
    inboxAlert,
    current,
    slide,
    select,
    step,
    toggleInbox,
    onBarWheel,
    onPanelWheel,
    showBar: showsTabBar(available, inbox),
  };
}

export type TabsController = ReturnType<typeof useTabs>;
