import { useCallback, useEffect, useRef, useState } from "react";
import { playChime } from "./chime";
import type { TimerSettings } from "./settings";
import {
  createTimer,
  EXTEND_MS,
  extendTimer,
  IDLE_STOPWATCH,
  isRunning,
  resetTimer,
  settle,
  stepMinutes,
  toggleStopwatch as toggledStopwatch,
  toggleTimer,
  withTimer,
  type Phase,
  type Stopwatch,
  type Timer,
  type TimersView,
} from "./timers";

/** Countdowns show whole seconds: two ticks a second keep them on time without busy work. */
const TICK_MS = 500;

/** A timer that just ended, shown on the closed island until `until`. */
export interface TimerAlert {
  label: string;
  phase?: Phase;
  until: number;
}

export interface TimersController {
  timers: Timer[];
  stopwatch: Stopwatch;
  now: number;
  view: TimersView;
  customMinutes: number;
  alert: TimerAlert | null;
  setView: (view: TimersView) => void;
  stepCustom: (direction: 1 | -1) => void;
  start: (minutes: number) => void;
  startPomodoro: () => void;
  toggle: (id: string) => void;
  reset: (id: string) => void;
  extend: (id: string) => void;
  remove: (id: string) => void;
  toggleStopwatch: () => void;
  resetStopwatch: () => void;
  dismissAlert: () => void;
}

const minutesLabel = (minutes: number) => `${minutes} min`;

/** Controller of the timers: the countdowns, the stopwatch and what happens when one ends.
 *  Turning the module off drops everything, so nothing rings for a hidden feature. */
export function useTimers(settings: TimerSettings, enabled: boolean): TimersController {
  const [timers, setTimers] = useState<Timer[]>([]);
  const [stopwatch, setStopwatch] = useState<Stopwatch>(IDLE_STOPWATCH);
  const [now, setNow] = useState(() => Date.now());
  const [view, setView] = useState<TimersView>("timers");
  const [custom, setCustom] = useState<number | null>(null);
  const [alert, setAlert] = useState<TimerAlert | null>(null);
  const nextId = useRef(0);
  const latest = useRef({ timers, settings });

  useEffect(() => {
    latest.current = { timers, settings };
  }, [timers, settings]);

  useEffect(() => {
    if (enabled) return;
    setTimers([]);
    setStopwatch(IDLE_STOPWATCH);
    setAlert(null);
  }, [enabled]);

  const newId = useCallback(() => `timer-${Date.now()}-${nextId.current++}`, []);

  // One tick: end the timers whose time is up, chime, raise the alert, chain the Pomodoro break.
  const tick = useCallback(() => {
    const at = Date.now();
    setNow(at);
    const { timers: current, settings: s } = latest.current;
    const { timers: settled, ended } = settle(current, at);
    if (ended.length === 0) return;
    const lastEnded = ended[ended.length - 1];
    const breakTimer = s.autoBreak && ended.some((t) => t.phase === "work") ? createTimer(newId(), "Pause", s.breakMinutes, at, "break") : null;
    setTimers(breakTimer ? withTimer(settled, breakTimer) : settled);
    setAlert({ label: lastEnded.label, phase: lastEnded.phase, until: at + s.alertSeconds * 1000 });
    if (s.chime) playChime(s.chimeVolume);
  }, [newId]);

  const active = timers.some(isRunning) || stopwatch.startedAt !== null || alert !== null;
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(id);
  }, [active, tick]);

  // The alert fades by itself.
  useEffect(() => {
    if (alert === null) return;
    const id = window.setTimeout(() => setAlert(null), Math.max(0, alert.until - Date.now()));
    return () => window.clearTimeout(id);
  }, [alert]);

  const add = useCallback(
    (minutes: number, label: string, phase?: Phase) => {
      const at = Date.now();
      setNow(at);
      setTimers((list) => withTimer(list, createTimer(newId(), label, minutes, at, phase)));
    },
    [newId],
  );

  const update = useCallback((id: string, change: (timer: Timer, at: number) => Timer) => {
    const at = Date.now();
    setNow(at);
    setTimers((list) => list.map((t) => (t.id === id ? change(t, at) : t)));
  }, []);

  const customMinutes = custom ?? settings.customMinutes;

  return {
    timers,
    stopwatch,
    now,
    view,
    customMinutes,
    alert,
    setView,
    stepCustom: (direction) => setCustom(stepMinutes(customMinutes, direction)),
    start: (minutes) => add(minutes, minutesLabel(minutes)),
    startPomodoro: () => add(settings.workMinutes, "Travail", "work"),
    toggle: (id) => update(id, toggleTimer),
    reset: (id) => update(id, (t) => resetTimer(t)),
    extend: (id) => update(id, (t, at) => extendTimer(t, EXTEND_MS, at)),
    remove: (id) => setTimers((list) => list.filter((t) => t.id !== id)),
    toggleStopwatch: () => {
      const at = Date.now();
      setNow(at);
      setStopwatch((w) => toggledStopwatch(w, at));
    },
    resetStopwatch: () => setStopwatch(IDLE_STOPWATCH),
    dismissAlert: () => setAlert(null),
  };
}

/** Display clock for a view that shows finer time (the stopwatch's tenths), only while shown. */
export function useDisplayNow(active: boolean, intervalMs: number, fallback: number): number {
  const [now, setNow] = useState(fallback);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [active, intervalMs]);
  return active ? now : fallback;
}
