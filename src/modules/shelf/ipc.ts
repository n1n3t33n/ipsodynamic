/** Bridge to the Rust shelf module: only ids go back, never paths. */
import { invoke } from "@tauri-apps/api/core";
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

export function clearShelf(): Promise<void> {
  return invoke("shelf_clear");
}

export function onShelfItems(handler: (items: ShelfItem[]) => void): Promise<UnlistenFn> {
  return listen<ShelfItem[]>("shelf:items", (event) => handler(event.payload));
}

export function onShelfHover(handler: (hovering: boolean) => void): Promise<UnlistenFn> {
  return listen<boolean>("shelf:hover", (event) => handler(event.payload));
}
