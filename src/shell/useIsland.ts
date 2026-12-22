import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { toIslandRect } from "../core/geometry";
import { COLLAPSE_DELAY_MS, needsCollapseTimer, nextMode } from "../core/islandMachine";
import { onPointerChange, setIslandRect } from "../core/ipc";

/** Island controller: drives the state machine and reports the island bounds to Rust. */
export function useIsland() {
  const ref = useRef<HTMLDivElement>(null);
  const [mode, dispatch] = useReducer(nextMode, "compact");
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
    if (!needsCollapseTimer(mode, pointerInside)) return;
    const timer = window.setTimeout(() => dispatch("collapse"), COLLAPSE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [mode, pointerInside]);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const report = () => {
      const rect = toIslandRect(element.getBoundingClientRect());
      if (!rect) return;
      setIslandRect(rect).catch((e) => console.error("[island] cannot report bounds", e));
    };

    const observer = new ResizeObserver(report);
    observer.observe(element);
    element.addEventListener("transitionend", report);
    report();
    return () => {
      observer.disconnect();
      element.removeEventListener("transitionend", report);
    };
  }, []);

  const onClick = useCallback(() => dispatch("click"), []);

  return { ref, mode, onClick };
}
