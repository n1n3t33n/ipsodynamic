/** Typed bridge to the Rust side. Components never call `invoke` directly. */
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { AppConfig, IslandRect } from "./types";

const POINTER_EVENT = "island:pointer";


export function getConfig(): Promise<AppConfig> {
  return invoke<AppConfig>("get_config");
}

export function setIslandRect(rect: IslandRect): Promise<void> {
  return invoke("set_island_rect", { rect });
}

export function onPointerChange(handler: (inside: boolean) => void): Promise<UnlistenFn> {
  return listen<boolean>(POINTER_EVENT, (event) => handler(event.payload));
}

/** Who takes files dropped on the island (mirrors `core::drop_target::DropTarget`). */
export type DropTarget = "shelf" | "apps";

export function setDropTarget(target: DropTarget): Promise<void> {
  return invoke("set_drop_target", { target });
}

const MODULES_CHANGED_EVENT = "modules:changed";

/** Fired with the map of enabled modules each time one is turned on or off. */
export function onModulesChange(handler: (modules: Record<string, boolean>) => void): Promise<UnlistenFn> {
  return listen<Record<string, boolean>>(MODULES_CHANGED_EVENT, (event) => handler(event.payload));
}
