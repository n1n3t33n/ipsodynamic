/** Bridge to the Rust lyrics lookup (part of the media module). */
import { invoke } from "@tauri-apps/api/core";
import type { Lyrics } from "./types";

export function getLyrics(title: string, artist: string, durationMs: number): Promise<Lyrics> {
  return invoke<Lyrics>("get_lyrics", { title, artist, durationMs: Math.max(0, Math.round(durationMs)) });
}
