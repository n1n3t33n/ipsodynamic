import { useCallback, useEffect, useState } from "react";
import { clearShelf, dragOut, getShelf, onShelfHover, onShelfItems, removeShelfItem } from "./ipc";
import type { ShelfItem } from "./types";

function report(action: string) {
  return (e: unknown) => console.error(`[shelf] ${action} failed`, e);
}

/** Controller: mirrors the shelf and the "file dragged over the island" state. */
export function useShelf() {
  const [items, setItems] = useState<ShelfItem[]>([]);
  const [hovering, setHovering] = useState(false);

  useEffect(() => {
    let live = true;
    const itemsListener = onShelfItems((next) => live && setItems(next));
    const hoverListener = onShelfHover((next) => live && setHovering(next));
    getShelf()
      .then((initial) => live && setItems(initial))
      .catch(report("load"));
    return () => {
      live = false;
      itemsListener.then((stop) => stop()).catch(report("unlisten"));
      hoverListener.then((stop) => stop()).catch(report("unlisten"));
    };
  }, []);

  const drag = useCallback((id: number) => {
    dragOut(id).catch(report("drag"));
  }, []);
  const remove = useCallback((id: number) => {
    removeShelfItem(id).catch(report("remove"));
  }, []);
  const clear = useCallback(() => {
    clearShelf().catch(report("clear"));
  }, []);

  return { items, hovering, drag, remove, clear };
}
