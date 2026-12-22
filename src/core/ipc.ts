/** Typed bridge to the Rust side. Components never call `invoke` directly. */
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { AppConfig, IslandRect } from "./types";

const POINTER_EVENT = "island:pointer";
const APPEARANCE_EVENT = "appearance:changed";

export function getConfig(): Promise<AppConfig> {
  return invoke<AppConfig>("get_config");
}

export function setIslandRect(rect: IslandRect): Promise<void> {
  return invoke("set_island_rect", { rect });
}

export function onPointerChange(handler: (inside: boolean) => void): Promise<UnlistenFn> {
  return listen<boolean>(POINTER_EVENT, (event) => handler(event.payload));
}

/** The payload is checked by `parseAppearance` before use. */
export function onAppearanceChange(handler: (appearance: unknown) => void): Promise<UnlistenFn> {
  return listen<unknown>(APPEARANCE_EVENT, (event) => handler(event.payload));
}
