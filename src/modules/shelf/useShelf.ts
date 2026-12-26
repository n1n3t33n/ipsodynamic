import { useCallback, useEffect, useState } from "react";
import { bundleShelf, clearShelf, dragOut, getShelf, onShelfHover, onShelfItems, pasteShelf, removeShelfItem } from "./ipc";
import { BUNDLE_ERROR_MS, localDay, type BundleStatus } from "./shelf";
import type { ShelfItem } from "./types";

function report(action: string) {
  return (e: unknown) => console.error(`[shelf] ${action} failed`, e);
}

/** Controller: mirrors the shelf and the "file dragged over the island" state. */
export function useShelf() {
  const [items, setItems] = useState<ShelfItem[]>([]);
  const [hovering, setHovering] = useState(false);
  const [bundleStatus, setBundleStatus] = useState<BundleStatus>("idle");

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

  // Ctrl+V while the island has the keyboard: copied files join the shelf.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "v" || !event.ctrlKey) return;
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      pasteShelf().catch(report("paste"));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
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

  const bundle = useCallback(() => {
    setBundleStatus("busy");
    bundleShelf(localDay(new Date()))
      .then(() => setBundleStatus("idle"))
      .catch((e) => {
        report("bundle")(e);
        setBundleStatus("failed");
      });
  }, []);

  useEffect(() => {
    if (bundleStatus !== "failed") return;
    const timer = window.setTimeout(() => setBundleStatus("idle"), BUNDLE_ERROR_MS);
    return () => window.clearTimeout(timer);
  }, [bundleStatus]);

  return { items, hovering, drag, remove, clear, bundle, bundleStatus };
}
