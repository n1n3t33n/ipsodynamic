import { describe, expect, it } from "vitest";
import { formatDate, formatTime, msToNextMinute } from "./clock";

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
