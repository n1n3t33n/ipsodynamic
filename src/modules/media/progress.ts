import type { MediaState, PlaybackStatus } from "./types";

const PRIORITY: Record<PlaybackStatus, number> = { playing: 50, paused: 20, stopped: 5 };

export function mediaPriority(state: MediaState): number {
  return PRIORITY[state.status];
}

/** Players report a position at a moment; while playing, time keeps running from there. */
export function currentPositionMs(state: MediaState, nowMs: number): number {
  const elapsed = state.status === "playing" && state.positionAtMs > 0 ? Math.max(0, nowMs - state.positionAtMs) : 0;
  const position = Math.max(0, state.positionMs + elapsed);
  return state.durationMs > 0 ? Math.min(position, state.durationMs) : position;
}

export function progressRatio(positionMs: number, durationMs: number): number {
  if (durationMs <= 0) return 0;
  return Math.min(1, Math.max(0, positionMs / durationMs));
}

/** 75000 → "1:15", 3_725_000 → "1:02:05". */
export function formatTime(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const [h, m, s] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** "Titre — Artiste", or just the title. */
export function headline(state: MediaState): string {
  return state.artist ? `${state.title} — ${state.artist}` : state.title;
}
