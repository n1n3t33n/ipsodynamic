import { useCallback, useEffect, useRef, type MouseEvent, type WheelEvent } from "react";
import type { IslandMode } from "../core/types";
import { DOUBLE_CLICK_MS, gestureAction, SWIPE_GAP_MS, swipeTravel, waitsForDoubleClick, wheelControlsVolume, wheelVolume, type Gesture, type GestureSettings } from "./gestures";
import type { SwipeAction } from "./shellSettings";

/** What the gestures can trigger; the app wires them to the island and to the modules. */
export interface GestureTargets {
  /** The usual island click (open / close). */
  island: () => void;
  playPause: () => void;
  stepVolume: (delta: number) => void;
  /** Hides the island (horizontal swipe set to dismiss). */
  dismiss: () => void;
  /** Right click: the quick menu (play, mute, do not disturb). */
  menu: () => void;
}

export interface PillHandlers {
  onClick: (event: MouseEvent) => void;
  onDoubleClick: (event: MouseEvent) => void;
  onMouseDown: (event: MouseEvent) => void;
  onAuxClick: (event: MouseEvent) => void;
  onWheel: (event: WheelEvent) => void;
  onContextMenu: (event: MouseEvent) => void;
}

const MIDDLE_BUTTON = 1;

/** Controller: turns mouse events on the island into actions, following the gesture settings. */
export function usePillGestures(mode: IslandMode, settings: GestureSettings & { swipeAction: SwipeAction }, targets: GestureTargets): PillHandlers {
  const pendingClick = useRef<number | null>(null);
  const pendingWheel = useRef(0);
  const swipe = useRef({ px: 0, at: 0 });
  const latest = useRef({ mode, settings, targets });
  useEffect(() => {
    latest.current = { mode, settings, targets };
  });

  const cancelPending = useCallback(() => {
    if (pendingClick.current !== null) window.clearTimeout(pendingClick.current);
    pendingClick.current = null;
  }, []);
  useEffect(() => cancelPending, [cancelPending]);

  const run = useCallback((gesture: Gesture) => {
    const { mode: m, settings: s, targets: t } = latest.current;
    const action = gestureAction(gesture, m, s);
    if (action === "island") t.island();
    if (action === "playPause") t.playPause();
  }, []);

  const onClick = useCallback(() => {
    const { mode: m, settings: s } = latest.current;
    cancelPending();
    if (!waitsForDoubleClick(m, s)) return run("click");
    pendingClick.current = window.setTimeout(() => {
      pendingClick.current = null;
      run("click");
    }, DOUBLE_CLICK_MS);
  }, [cancelPending, run]);

  const onDoubleClick = useCallback(() => {
    cancelPending();
    run("doubleClick");
  }, [cancelPending, run]);

  // Prevents the browser's autoscroll cursor on a middle press.
  const onMouseDown = useCallback((event: MouseEvent) => {
    if (event.button === MIDDLE_BUTTON) event.preventDefault();
  }, []);

  const onAuxClick = useCallback(
    (event: MouseEvent) => {
      if (event.button === MIDDLE_BUTTON) run("middleClick");
    },
    [run],
  );

  const onWheel = useCallback((event: WheelEvent) => {
    const { mode: m, settings: s, targets: t } = latest.current;
    if (s.swipeAction === "dismiss") {
      const fresh = event.timeStamp - swipe.current.at > SWIPE_GAP_MS;
      const travel = swipeTravel(fresh ? 0 : swipe.current.px, event.deltaX, event.deltaY);
      swipe.current = { px: travel.pendingPx, at: event.timeStamp };
      if (travel.dismiss) return t.dismiss();
    }
    if (!wheelControlsVolume(m, s)) {
      pendingWheel.current = 0;
      return;
    }
    const { delta, pendingPx } = wheelVolume(pendingWheel.current, event.deltaY);
    pendingWheel.current = pendingPx;
    if (delta !== 0) t.stepVolume(delta);
  }, []);

  const onContextMenu = useCallback((event: MouseEvent) => {
    event.preventDefault();
    latest.current.targets.menu();
  }, []);

  return { onClick, onDoubleClick, onMouseDown, onAuxClick, onWheel, onContextMenu };
}
