import { describe, expect, it } from "vitest";
import {
  alertText,
  createTimer,
  extendTimer,
  formatCountdown,
  formatStopwatch,
  IDLE_STOPWATCH,
  MAX_TIMERS,
  MINUTE_MS,
  progress,
  remainingMs,
  resetTimer,
  settle,
  soonest,
  stepMinutes,
  stopwatchElapsed,
  timersPanelHeight,
  toggleStopwatch,
  toggleTimer,
  withTimer,
} from "./timers";

const T0 = 1_000_000;

describe("countdowns", () => {
  it("count down from the end time, without drift", () => {
    const t = createTimer("a", "5 min", 5, T0);
    expect(remainingMs(t, T0)).toBe(5 * MINUTE_MS);
    expect(remainingMs(t, T0 + 61_000)).toBe(5 * MINUTE_MS - 61_000);
    expect(remainingMs(t, T0 + 10 * MINUTE_MS)).toBe(0);
    expect(progress(t, T0 + 150_000)).toBeCloseTo(0.5);
  });

  it("pause and resume keep the time left", () => {
    const t = createTimer("a", "1 min", 1, T0);
    const paused = toggleTimer(t, T0 + 20_000);
    expect(paused.endsAt).toBeNull();
    expect(remainingMs(paused, T0 + 999_999)).toBe(40_000);
    const resumed = toggleTimer(paused, T0 + 100_000);
    expect(remainingMs(resumed, T0 + 110_000)).toBe(30_000);
    expect(t.endsAt).toBe(T0 + MINUTE_MS); // input untouched
  });

  it("end once, then can be reset or given more time", () => {
    const t = createTimer("a", "1 min", 1, T0);
    expect(settle([t], T0 + 59_000).ended).toEqual([]);
    const { timers, ended } = settle([t], T0 + MINUTE_MS);
    expect(ended).toHaveLength(1);
    expect(timers[0].finished).toBe(true);
    expect(settle(timers, T0 + 2 * MINUTE_MS).ended).toEqual([]); // not twice
    expect(resetTimer(timers[0])).toMatchObject({ finished: false, endsAt: null, remainingMs: MINUTE_MS });
    const again = extendTimer(timers[0], MINUTE_MS, T0 + 2 * MINUTE_MS);
    expect(remainingMs(again, T0 + 2 * MINUTE_MS)).toBe(MINUTE_MS);
    expect(toggleTimer(timers[0], T0)).toBe(timers[0]);
  });

  it("extend a running or paused timer", () => {
    const running = createTimer("a", "1 min", 1, T0);
    expect(remainingMs(extendTimer(running, MINUTE_MS, T0), T0)).toBe(2 * MINUTE_MS);
    const paused = toggleTimer(running, T0 + 30_000);
    expect(extendTimer(paused, MINUTE_MS, T0).remainingMs).toBe(90_000);
  });

  it("keep at most six, dropping finished ones first", () => {
    const done = { ...createTimer("old", "x", 1, T0), finished: true };
    let list = [done];
    for (let i = 0; i < MAX_TIMERS; i++) list = withTimer(list, createTimer(`t${i}`, "x", 1, T0));
    expect(list).toHaveLength(MAX_TIMERS);
    expect(list.some((t) => t.id === "old")).toBe(false);
    expect(list[0].id).toBe(`t${MAX_TIMERS - 1}`);
  });

  it("show the one that ends first on the closed island", () => {
    const long = createTimer("long", "x", 10, T0);
    const short = createTimer("short", "x", 2, T0);
    const paused = toggleTimer(createTimer("p", "x", 1, T0), T0);
    expect(soonest([long, short, paused], T0)?.id).toBe("short");
    expect(soonest([paused], T0)).toBeUndefined();
  });
});

describe("stopwatch", () => {
  it("adds up the running periods", () => {
    const started = toggleStopwatch(IDLE_STOPWATCH, T0);
    const paused = toggleStopwatch(started, T0 + 5_000);
    expect(stopwatchElapsed(paused, T0 + 60_000)).toBe(5_000);
    const again = toggleStopwatch(paused, T0 + 60_000);
    expect(stopwatchElapsed(again, T0 + 62_500)).toBe(7_500);
  });
});

describe("formatting", () => {
  it("rounds countdowns up and shows hours when needed", () => {
    expect(formatCountdown(59_001)).toBe("1:00");
    expect(formatCountdown(0)).toBe("0:00");
    expect(formatCountdown(3_723_000)).toBe("1:02:03");
    expect(formatStopwatch(65_432)).toBe("1:05.4");
  });

  it("words the alert by phase", () => {
    expect(alertText("5 min")).toBe("5 min écoulées");
    expect(alertText("Travail", "work")).toContain("pause");
    expect(alertText("Pause", "break")).toBe("Pause terminée");
  });
});

describe("custom duration", () => {
  it("steps by 1, 5 then 15 minutes, both ways, within 1-180", () => {
    expect(stepMinutes(10, 1)).toBe(11);
    expect(stepMinutes(20, 1)).toBe(25);
    expect(stepMinutes(25, -1)).toBe(20);
    expect(stepMinutes(20, -1)).toBe(19);
    expect(stepMinutes(60, 1)).toBe(75);
    expect(stepMinutes(75, -1)).toBe(60);
    expect(stepMinutes(1, -1)).toBe(1);
    expect(stepMinutes(180, 1)).toBe(180);
  });
});

describe("panel height", () => {
  it("grows with every timer: no scrolling inside the list", () => {
    expect(timersPanelHeight("timers", 1)).toBeGreaterThan(timersPanelHeight("timers", 0));
    expect(timersPanelHeight("timers", 6)).toBeGreaterThan(timersPanelHeight("timers", 3));
    expect(timersPanelHeight("stopwatch", 5)).toBe(timersPanelHeight("stopwatch", 0));
  });
});
