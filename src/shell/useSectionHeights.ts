import { useCallback, useEffect, useRef, useState } from "react";

export type SectionHeights = Readonly<Record<string, number>>;

/** Rendered height of an observed box, rounded up so text never gets clipped by a fraction. */
function blockSize(entry: ResizeObserverEntry): number {
  const box = entry.borderBoxSize?.[0];
  return Math.ceil(box ? box.blockSize : entry.target.getBoundingClientRect().height);
}

/**
 * Controller: measures each open-island section as laid out, so the island takes exactly the
 * height of what it shows (text size, wrapped lines and list lengths included).
 * `measure(id)` gives the ref callback for the section of that content.
 */
export function useSectionHeights(): { heights: SectionHeights; measure: (id: string) => (el: HTMLElement | null) => void } {
  const [heights, setHeights] = useState<SectionHeights>({});
  const ids = useRef(new Map<Element, string>());
  const observer = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    const ro = new ResizeObserver((entries) => {
      setHeights((current) => {
        let next: Record<string, number> | null = null;
        for (const entry of entries) {
          const id = ids.current.get(entry.target);
          const size = blockSize(entry);
          if (id === undefined || size <= 0 || current[id] === size) continue;
          next ??= { ...current };
          next[id] = size;
        }
        return next ?? current;
      });
    });
    observer.current = ro;
    for (const el of ids.current.keys()) ro.observe(el);
    return () => {
      ro.disconnect();
      observer.current = null;
    };
  }, []);

  const callbacks = useRef(new Map<string, (el: HTMLElement | null) => void>());
  const measure = useCallback((id: string) => {
    const known = callbacks.current.get(id);
    if (known) return known;
    let attached: HTMLElement | null = null;
    const callback = (el: HTMLElement | null) => {
      if (attached) {
        observer.current?.unobserve(attached);
        ids.current.delete(attached);
      }
      attached = el;
      if (el) {
        ids.current.set(el, id);
        observer.current?.observe(el);
      }
    };
    callbacks.current.set(id, callback);
    return callback;
  }, []);

  return { heights, measure };
}
