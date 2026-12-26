/** Bridge to the Rust shelf module: only ids go back, never paths. */
import { invoke } from "@tauri-apps/api/core";

/** Adds the files copied in Explorer; resolves to how many were added. */
export const pasteShelf = () => invoke<number>("shelf_paste");
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { ShelfItem } from "./types";

export function getShelf(): Promise<ShelfItem[]> {
  return invoke<ShelfItem[]>("get_shelf");
}

export function dragOut(id: number): Promise<void> {
  return invoke("shelf_drag_out", { id });
}

export function removeShelfItem(id: number): Promise<void> {
  return invoke("shelf_remove", { id });
}

/** A new ZIP of the shelf in Downloads; it then shows up on the shelf. */
export function bundleShelf(day: string): Promise<void> {
  return invoke("shelf_bundle", { day });
}

export function clearShelf(): Promise<void> {
  return invoke("shelf_clear");
}

export function onShelfItems(handler: (items: ShelfItem[]) => void): Promise<UnlistenFn> {
  return listen<ShelfItem[]>("shelf:items", (event) => handler(event.payload));
}

export function onShelfHover(handler: (hovering: boolean) => void): Promise<UnlistenFn> {
  return listen<boolean>("shelf:hover", (event) => handler(event.payload));
}
