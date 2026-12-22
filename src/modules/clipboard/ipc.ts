/** Bridge to the Rust clipboard module: only ids go back, never texts. */
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { ClipEntry } from "./types";

export function getClipboardHistory(): Promise<ClipEntry[]> {
  return invoke<ClipEntry[]>("get_clipboard_history");
}

export function copyClip(id: number): Promise<void> {
  return invoke("clipboard_copy", { id });
}

export function removeClip(id: number): Promise<void> {
  return invoke("clipboard_remove", { id });
}

export function clearClips(): Promise<void> {
  return invoke("clipboard_clear");
}

export function onClipboardHistory(handler: (entries: ClipEntry[]) => void): Promise<UnlistenFn> {
  return listen<ClipEntry[]>("clipboard:history", (event) => handler(event.payload));
}
