import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { EMPTY_APPS, ERROR_VISIBLE_MS, errorMessage, LAUNCH_FEEDBACK_MS, moveId, nearestSlot, type AppsView, type Point } from "./apps";
import { addApp, getApps, onAppsHover, onAppsRefused, onAppsState, openApp, removeApp, reorderApps, resetApps } from "./ipc";
import type { AppPreset, AppsState } from "./types";

const logged = (what: string) => (e: unknown) => console.error(`[apps] ${what}`, e);

/** Clears a value some time after it was set (feedback that fades by itself). */
function useAutoClear<T>(value: T | null, clear: () => void, ms: number) {
  useEffect(() => {
    if (value === null) return;
    const timer = window.setTimeout(clear, ms);
    return () => window.clearTimeout(timer);
  }, [value, clear, ms]);
}

export interface AppsController {
  state: AppsState;
  view: AppsView;
  /** Tile just opened (brief glow) / that failed to open (brief shake). */
  launched: string | null;
  failed: string | null;
  error: string | null;
  /** Files are being dragged over the island while the apps own the drop. */
  hovering: boolean;
  launch: (id: string) => void;
  add: (label: string, target: string) => Promise<boolean>;
  addPreset: (preset: AppPreset) => void;
  remove: (id: string) => void;
  reorder: (ids: string[]) => void;
  reset: () => void;
  setView: (view: AppsView) => void;
}

/** Controller: mirrors the pinned apps, opens them by id, edits the list (saved in Rust). */
export function useApps(): AppsController {
  const [state, setState] = useState<AppsState>(EMPTY_APPS);
  const [view, setView] = useState<AppsView>("grid");
  const [launched, setLaunched] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hovering, setHovering] = useState(false);

  useEffect(() => {
    let live = true;
    const listeners = [
      onAppsState((next) => live && setState(next)),
      onAppsHover((next) => live && setHovering(next)),
      onAppsRefused((reason) => live && setError(errorMessage(reason, "Pas épinglé"))),
    ];
    getApps()
      .then((initial) => live && setState(initial))
      .catch(logged("cannot load the apps"));
    return () => {
      live = false;
      listeners.forEach((l) => l.then((stop) => stop()).catch(logged("unlisten failed")));
    };
  }, []);

  useAutoClear(launched, useCallback(() => setLaunched(null), []), LAUNCH_FEEDBACK_MS);
  useAutoClear(failed, useCallback(() => setFailed(null), []), LAUNCH_FEEDBACK_MS);
  useAutoClear(error, useCallback(() => setError(null), []), ERROR_VISIBLE_MS);

  const reload = useCallback(() => {
    getApps().then(setState).catch(logged("cannot reload the apps"));
  }, []);

  const launch = useCallback((id: string) => {
    openApp(id)
      .then(() => {
        setError(null);
        setLaunched(id);
      })
      .catch((e) => {
        setFailed(id);
        setError(errorMessage(e));
      });
  }, []);

  const add = useCallback(async (label: string, target: string) => {
    try {
      setState(await addApp(label, target));
      setError(null);
      setView("grid");
      return true;
    } catch (e) {
      setError(errorMessage(e, "Pas épinglé"));
      return false;
    }
  }, []);

  const addPreset = useCallback((preset: AppPreset) => void add(preset.label, preset.target), [add]);

  // Remove and reorder show at once; a refusal puts the saved list back.
  const remove = useCallback(
    (id: string) => {
      setState((s) => ({ ...s, apps: s.apps.filter((a) => a.id !== id) }));
      removeApp(id).then(setState).catch((e) => {
        setError(errorMessage(e, "Pas retiré"));
        reload();
      });
    },
    [reload],
  );

  const reorder = useCallback(
    (ids: string[]) => {
      setState((s) => ({ ...s, apps: ids.map((id) => s.apps.find((a) => a.id === id)).filter((a) => a !== undefined) }));
      reorderApps(ids).then(setState).catch((e) => {
        setError(errorMessage(e, "Ordre non enregistré"));
        reload();
      });
    },
    [reload],
  );

  const reset = useCallback(() => {
    resetApps().then(setState).catch((e) => setError(errorMessage(e, "Pas rétabli")));
  }, []);

  return { state, view, launched, failed, error, hovering, launch, add, addPreset, remove, reorder, reset, setView };
}

export interface TileDrag {
  /** Ids in the order to show (the live order while a tile is dragged). */
  order: string[];
  dragging: string | null;
  start: (id: string, grid: HTMLElement | null) => void;
  move: (id: string, point: Point) => void;
  end: () => void;
  /** True right after a drag: the click that ends it must not open the tile. */
  consumeClick: () => boolean;
}

/**
 * Controller of drag-to-reorder: slot centres are measured when the drag starts, the
 * order follows the pointer, and the new order is committed once, on release.
 */
export function useTileDrag(ids: readonly string[], onCommit: (ids: string[]) => void): TileDrag {
  const [live, setLive] = useState<string[] | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const centers = useRef<Point[]>([]);
  const justDragged = useRef(false);

  const start = useCallback(
    (id: string, grid: HTMLElement | null) => {
      const slots = grid ? Array.from(grid.querySelectorAll<HTMLElement>("[data-slot]")) : [];
      centers.current = slots.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
      justDragged.current = true;
      setDragging(id);
      setLive([...ids]);
    },
    [ids],
  );

  const move = useCallback((id: string, point: Point) => {
    const slot = nearestSlot(centers.current, point.x, point.y);
    if (slot < 0) return;
    setLive((order) => {
      if (!order || order.indexOf(id) === slot) return order;
      return moveId(order, id, slot);
    });
  }, []);

  const end = useCallback(() => {
    if (live && live.some((id, i) => id !== ids[i])) onCommit(live);
    setLive(null);
    setDragging(null);
    window.setTimeout(() => (justDragged.current = false), 0);
  }, [live, ids, onCommit]);

  const consumeClick = useCallback(() => {
    const dragged = justDragged.current;
    justDragged.current = false;
    return dragged;
  }, []);

  return { order: live ?? [...ids], dragging, start, move, end, consumeClick };
}

/** Controller of the "Ajouter" form: two fields, submitted to Rust, cleared on success. */
export function useAddForm(onAdd: (label: string, target: string) => Promise<boolean>) {
  const [label, setLabel] = useState("");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !target.trim()) return;
    setBusy(true);
    const ok = await onAdd(label, target);
    setBusy(false);
    if (ok) {
      setLabel("");
      setTarget("");
    }
  };
  return { label, setLabel, target, setTarget, busy, submit };
}
