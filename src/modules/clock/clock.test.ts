import { describe, expect, it } from "vitest";
import { clockPanelHeight, formatDate, formatSeconds, formatTime, handAngles, msToNextMinute, msToNextSecond, ringOffset } from "./clock";
import { batteryTone } from "./overview";
import { DEFAULT_OVERVIEW_SETTINGS, readOverviewSettings } from "./settings";

describe("clock", () => {
  it("formats a 24-hour time with leading zeros", () => {
    expect(formatTime(new Date(2026, 11, 25, 9, 5, 30))).toBe("09:05");
    expect(formatTime(new Date(2026, 11, 25, 23, 59))).toBe("23:59");
  });

  it("formats a capitalised French date", () => {
    expect(formatDate(new Date(2026, 11, 25))).toBe("Vendredi 25 décembre");
  });

  it("waits until the next minute boundary", () => {
    expect(msToNextMinute(new Date(2026, 0, 1, 10, 0, 0, 0))).toBe(60_000);
    expect(msToNextMinute(new Date(2026, 0, 1, 10, 0, 59, 500))).toBe(500);
  });
});

describe("overview", () => {
  it("points the hands like a real clock", () => {
    expect(handAngles(new Date(2026, 0, 1, 3, 0, 0))).toEqual({ hour: 90, minute: 0, second: 0 });
    expect(handAngles(new Date(2026, 0, 1, 15, 30, 15)).hour).toBeCloseTo(105.125);
    expect(handAngles(new Date(2026, 0, 1, 15, 30, 15)).second).toBe(90);
  });

  it("ticks on the second", () => {
    expect(formatSeconds(new Date(2026, 0, 1, 9, 5, 7))).toBe(":07");
    expect(msToNextSecond(new Date(2026, 0, 1, 9, 5, 7, 250))).toBe(750);
  });

  it("fills the ring and shrinks a lone digital time", () => {
    expect(ringOffset(100, 100)).toBe(0);
    expect(ringOffset(25, 100)).toBe(75);
    expect(ringOffset(140, 100)).toBe(0);
    expect(clockPanelHeight("digital", false)).toBeLessThan(clockPanelHeight("digital", true));
    expect(clockPanelHeight("analog", false)).toBe(clockPanelHeight("digital", true));
  });

  it("colours the battery", () => {
    expect(batteryTone({ percent: 50, charging: true, plugged: true, health: null })).toBe("charging");
    expect(batteryTone({ percent: 15, charging: false, plugged: false, health: null })).toBe("low");
    expect(batteryTone({ percent: 60, charging: false, plugged: false, health: null })).toBe("normal");
  });

  it("reads its settings, falling back on bad values", () => {
    expect(readOverviewSettings({})).toEqual(DEFAULT_OVERVIEW_SETTINGS);
    expect(readOverviewSettings({ overview: { clockStyle: "analog", showSeconds: true, showDate: "x" } })).toEqual({
      ...DEFAULT_OVERVIEW_SETTINGS,
      clockStyle: "analog",
      showSeconds: true,
    });
  });
});
