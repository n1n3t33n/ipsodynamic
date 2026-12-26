/** Bridge to the Rust lyrics lookup (part of the media module). */
import { invoke } from "@tauri-apps/api/core";
import type { Lyrics } from "./types";

/** Opens a Genius search for the track in the browser (the address is built in Rust). */
export function openLyricsSearch(title: string, artist: string): Promise<void> {
  return invoke("open_lyrics_search", { title, artist });
}

export function getLyrics(title: string, artist: string, durationMs: number): Promise<Lyrics> {
  return invoke<Lyrics>("get_lyrics", { title, artist, durationMs: Math.max(0, Math.round(durationMs)) });
}
