/** Bridge to the Rust system module. */
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { AppAudio, Osd, OutputDevice, SystemAction, SystemState } from "./types";

export function getSystemState(): Promise<SystemState> {
  return invoke<SystemState>("get_system_state");
}

export function controlSystem(action: SystemAction): Promise<void> {
  return invoke("system_control", { action });
}

/** The system tab opened (true) or closed: the detailed measures run only in between. */
export function watchSystem(watching: boolean): Promise<void> {
  return invoke("system_watch", { watching });
}

export function getAudioApps(icons: boolean): Promise<AppAudio[]> {
  return invoke<AppAudio[]>("get_audio_apps", { icons });
}

export function getAudioOutputs(): Promise<OutputDevice[]> {
  return invoke<OutputDevice[]>("get_audio_outputs");
}

export function onSystemState(handler: (state: SystemState) => void): Promise<UnlistenFn> {
  return listen<SystemState>("system:state", (event) => handler(event.payload));
}

export function onOsd(handler: (osd: Osd) => void): Promise<UnlistenFn> {
  return listen<Osd>("system:osd", (event) => handler(event.payload));
}

/** Output level 0–100, sent while the system tab is open. */
export function onPeak(handler: (level: number) => void): Promise<UnlistenFn> {
  return listen<number>("system:peak", (event) => handler(event.payload));
}
