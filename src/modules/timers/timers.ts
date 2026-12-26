/** Timers logic (pure: no React, no clock of its own; `now` is always given in ms). */

export type Phase = "work" | "break";

/** A countdown. Running: `endsAt` is set. Paused or not started: `remainingMs` holds the rest. */
export interface Timer {
  id: string;
  label: string;
  totalMs: number;
  endsAt: number | null;
  remainingMs: number;
  finished: boolean;
  /** Part of a Pomodoro cycle. */
  phase?: Phase;
}

export interface Stopwatch {
  startedAt: number | null;
  /** Time counted before the last start. */
  elapsedMs: number;
}

export const MINUTE_MS = 60_000;
export const PRESET_MINUTES = [1, 5, 15, 25] as const;
export const EXTEND_MS = MINUTE_MS;
export const MAX_TIMERS = 6;
export const MIN_CUSTOM_MINUTES = 1;
export const MAX_CUSTOM_MINUTES = 180;
export const IDLE_STOPWATCH: Stopwatch = { startedAt: null, elapsedMs: 0 };

/** Shown first while a timer just ended; above the music, below an agent waiting for you. */
export const ALERT_PRIORITY = 95;
/** A running countdown outranks paused music but not music that plays. */
export const RUNNING_PRIORITY = 45;
export const IDLE_PRIORITY = 0;

export function createTimer(id: string, label: string, minutes: number, now: number, phase?: Phase): Timer {
  const totalMs = Math.max(1, Math.round(minutes * MINUTE_MS));
  return { id, label, totalMs, endsAt: now + totalMs, remainingMs: totalMs, finished: false, phase };
}

export function remainingMs(timer: Timer, now: number): number {
  if (timer.finished) return 0;
  return timer.endsAt === null ? timer.remainingMs : Math.max(0, timer.endsAt - now);
}

export const isRunning = (timer: Timer): boolean => timer.endsAt !== null && !timer.finished;

/** 0 at the start, 1 when done. */
export function progress(timer: Timer, now: number): number {
  return timer.totalMs <= 0 ? 1 : Math.min(1, Math.max(0, 1 - remainingMs(timer, now) / timer.totalMs));
}

/** Pause a running timer, resume a paused one; a finished timer stays as it is. */
export function toggleTimer(timer: Timer, now: number): Timer {
  if (timer.finished) return timer;
  if (timer.endsAt !== null) return { ...timer, endsAt: null, remainingMs: Math.max(0, timer.endsAt - now) };
  return { ...timer, endsAt: now + timer.remainingMs };
}

/** Back to its full duration, paused. */
export function resetTimer(timer: Timer): Timer {
  return { ...timer, endsAt: null, remainingMs: timer.totalMs, finished: false };
}

/** More time: a finished timer starts again for that long, others just get longer. */
export function extendTimer(timer: Timer, ms: number, now: number): Timer {
  if (timer.finished) return { ...timer, totalMs: ms, endsAt: now + ms, remainingMs: ms, finished: false };
  const totalMs = timer.totalMs + ms;
  if (timer.endsAt !== null) return { ...timer, totalMs, endsAt: timer.endsAt + ms };
  return { ...timer, totalMs, remainingMs: timer.remainingMs + ms };
}

/** Marks the timers whose time is up. Returns new timers and the ones that just ended. */
export function settle(timers: readonly Timer[], now: number): { timers: Timer[]; ended: Timer[] } {
  const ended: Timer[] = [];
  const next = timers.map((t) => {
    if (!isRunning(t) || (t.endsAt ?? 0) > now) return t;
    const done = { ...t, endsAt: null, remainingMs: 0, finished: true };
    ended.push(done);
    return done;
  });
  return { timers: next, ended };
}

/** The newest timers first, never more than MAX_TIMERS (the oldest finished ones go first). */
export function withTimer(timers: readonly Timer[], timer: Timer): Timer[] {
  const next = [timer, ...timers];
  while (next.length > MAX_TIMERS) {
    const oldestDone = next.map((t) => t.finished).lastIndexOf(true);
    next.splice(oldestDone >= 0 ? oldestDone : next.length - 1, 1);
  }
  return next;
}

/** The timer the closed island shows: the running one that ends first. */
export function soonest(timers: readonly Timer[], now: number): Timer | undefined {
  return timers.filter(isRunning).sort((a, b) => remainingMs(a, now) - remainingMs(b, now))[0];
}

export function stopwatchElapsed(watch: Stopwatch, now: number): number {
  return watch.elapsedMs + (watch.startedAt === null ? 0 : Math.max(0, now - watch.startedAt));
}

export function toggleStopwatch(watch: Stopwatch, now: number): Stopwatch {
  if (watch.startedAt === null) return { ...watch, startedAt: now };
  return { startedAt: null, elapsedMs: stopwatchElapsed(watch, now) };
}

/** "4:05", "1:02:03"; seconds round up so a countdown shows 0:00 only when it is over. */
export function formatCountdown(ms: number): string {
  return formatClock(Math.ceil(Math.max(0, ms) / 1000));
}

/** "4:05.3": tenths for the stopwatch. */
export function formatStopwatch(ms: number): string {
  const safe = Math.max(0, ms);
  return `${formatClock(Math.floor(safe / 1000))}.${Math.floor((safe % 1000) / 100)}`;
}

function formatClock(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = String(totalSeconds % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function clampMinutes(minutes: number): number {
  return Math.min(MAX_CUSTOM_MINUTES, Math.max(MIN_CUSTOM_MINUTES, Math.round(minutes)));
}

/** "+ / -" buttons: 1 min steps up to 20, then 5 up to 60, then 15; symmetric both ways. */
export function stepMinutes(minutes: number, direction: 1 | -1): number {
  const base = direction > 0 ? minutes : minutes - 1;
  const step = base >= 60 ? 15 : base >= 20 ? 5 : 1;
  return clampMinutes(minutes + direction * step);
}

export type TimersView = "timers" | "stopwatch";

const HEADER_PX = 26;
const ROW_GAP_PX = 8;
const CONTROLS_PX = 30;
const CARD_PX = 52;
const CARD_GAP_PX = 6;
const VISIBLE_CARDS = 3;
const STOPWATCH_PX = 76;

/** Height of the tab's page, for the island's size animation. */
export function timersPanelHeight(view: TimersView, timerCount: number): number {
  if (view === "stopwatch") return HEADER_PX + ROW_GAP_PX + STOPWATCH_PX;
  const cards = Math.min(VISIBLE_CARDS, timerCount);
  const list = cards === 0 ? 0 : ROW_GAP_PX + cards * CARD_PX + (cards - 1) * CARD_GAP_PX;
  return HEADER_PX + ROW_GAP_PX + CONTROLS_PX + list;
}

/** What the alert says when a timer ends. */
export function alertText(label: string, phase?: Phase): string {
  if (phase === "work") return "Travail fini, place à la pause";
  if (phase === "break") return "Pause terminée";
  return `${label} écoulées`;
}
