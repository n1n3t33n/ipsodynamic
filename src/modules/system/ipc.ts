/** Bridge to the Rust system module. */
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { Osd, SystemAction, SystemState } from "./types";

export function getSystemState(): Promise<SystemState> {
  return invoke<SystemState>("get_system_state");
}

export function controlSystem(action: SystemAction): Promise<void> {
  return invoke("system_control", { action });
}

export function onSystemState(handler: (state: SystemState) => void): Promise<UnlistenFn> {
  return listen<SystemState>("system:state", (event) => handler(event.payload));
}

export function onOsd(handler: (osd: Osd) => void): Promise<UnlistenFn> {
  return listen<Osd>("system:osd", (event) => handler(event.payload));
}
