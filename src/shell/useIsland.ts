import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { IslandEvent, IslandMode } from "../core/types";
import { reachEdge, toIslandRect, type DockEdge } from "../core/geometry";
import { needsCollapseTimer, nextMode } from "../core/islandMachine";
import { onPointerChange, setIslandRect } from "../core/ipc";

interface Behavior {
  openOnHover: boolean;
  /** Off: an open island stays open until the next click. */
  autoCollapse: boolean;
  /** Seconds before an open island closes once the pointer has left it. */
  collapseDelay: number;
  /** Escape closes the open island (while its window has the keyboard). */
  escapeCloses: boolean;
}

const MS_PER_S = 1000;

/** Island controller: drives the state machine and reports the island bounds to Rust. */
export function useIsland({ openOnHover, autoCollapse, collapseDelay, escapeCloses }: Behavior, edge: DockEdge) {
  const ref = useRef<HTMLDivElement>(null);
  const reducer = useCallback((mode: IslandMode, event: IslandEvent) => nextMode(mode, event, openOnHover), [openOnHover]);
  const [mode, dispatch] = useReducer(reducer, "compact");
  const [pointerInside, setPointerInside] = useState(false);

  useEffect(() => {
    const unlisten = onPointerChange((inside) => {
      setPointerInside(inside);
      dispatch(inside ? "pointerEnter" : "pointerLeave");
    });
    return () => {
      unlisten.then((stop) => stop()).catch((e) => console.error("[island] unlisten failed", e));
    };
  }, []);

  useEffect(() => {
    if (!autoCollapse || !needsCollapseTimer(mode, pointerInside)) return;
    const timer = window.setTimeout(() => dispatch("collapse"), collapseDelay * MS_PER_S);
    return () => window.clearTimeout(timer);
  }, [mode, pointerInside, autoCollapse, collapseDelay]);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const report = () => {
      const rect = toIslandRect(element.getBoundingClientRect());
      if (!rect) return;
      setIslandRect(reachEdge(rect, edge, { width: window.innerWidth, height: window.innerHeight })).catch((e) => console.error("[island] cannot report bounds", e));
    };

    const observer = new ResizeObserver(report);
    observer.observe(element);
    element.addEventListener("transitionend", report);
    report();
    return () => {
      observer.disconnect();
      element.removeEventListener("transitionend", report);
    };
  }, [edge]);

  useEffect(() => {
    if (!escapeCloses) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dispatch("collapse");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [escapeCloses]);

  const onClick = useCallback(() => dispatch("click"), []);

  return { ref, mode, onClick };
}
