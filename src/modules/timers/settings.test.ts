import { describe, expect, it } from "vitest";
import { DEFAULT_TIMER_SETTINGS, readTimerSettings } from "./settings";

describe("readTimerSettings", () => {
  it("reads saved values and converts the volume", () => {
    const s = readTimerSettings({ timers: { workMinutes: 50, chimeVolume: 30, autoBreak: false } });
    expect(s).toMatchObject({ workMinutes: 50, chimeVolume: 0.3, autoBreak: false, breakMinutes: 5 });
  });

  it("keeps defaults for wrong values and clamps out-of-range ones", () => {
    expect(readTimerSettings({})).toEqual(DEFAULT_TIMER_SETTINGS);
    expect(readTimerSettings({ timers: { chime: "on", workMinutes: 900 } })).toMatchObject({ chime: true, workMinutes: 90 });
  });
});
