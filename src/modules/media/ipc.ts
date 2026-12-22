/** Bridge to the Rust media module. */
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { MediaAction, MediaState } from "./types";

const STATE_EVENT = "media:state";

export function getMediaState(): Promise<MediaState | null> {
  return invoke<MediaState | null>("get_media_state");
}

export function controlMedia(action: MediaAction): Promise<void> {
  return invoke("media_control", { action });
}

export function onMediaState(handler: (state: MediaState | null) => void): Promise<UnlistenFn> {
  return listen<MediaState | null>(STATE_EVENT, (event) => handler(event.payload));
}
