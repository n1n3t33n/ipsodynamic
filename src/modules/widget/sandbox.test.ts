import { describe, expect, it } from "vitest";
import { MAX_RESULT_CHARS, readResult, snapshotAt, workerSource } from "./sandbox";
import { readWidgetSettings } from "./settings";

describe("widget sandbox", () => {
  it("accepts a short line of text and nothing else", () => {
    expect(readResult({ ok: true, text: "  a\n b  " })).toEqual({ ok: true, text: "a b" });
    expect(readResult({ ok: true, text: "x".repeat(200) })).toEqual({ ok: true, text: "x".repeat(MAX_RESULT_CHARS) });
    expect(readResult({ ok: false, text: "boom" })).toEqual({ ok: false, error: "boom" });
    expect(readResult({ ok: true, text: 42 })).toEqual({ ok: false, error: "réponse illisible" });
    expect(readResult(null)).toEqual({ ok: false, error: "réponse illisible" });
  });

  it("builds the snapshot of a moment", () => {
    const snapshot = snapshotAt(new Date(2026, 11, 27, 9, 5), { music: true, timer: false, alert: false }, null);
    expect(snapshot).toEqual({ time: "09:05", date: "2026-12-27", hour: 9, minute: 5, weekday: 0, music: true, timer: false, alert: false, battery: null });
  });

  it("runs the user's code after the lock-down, inside its own scope", () => {
    const source = workerSource("function render() { return 1; }");
    expect(source.indexOf("blocked")).toBeLessThan(source.indexOf("function render()"));
    expect(source).toContain('"fetch"');
  });

  it("reads its settings with safe defaults", () => {
    expect(readWidgetSettings({ overview: { widgetEnabled: true, widgetInterval: 500, widgetCode: 3 } })).toMatchObject({ enabled: true, interval: 60, inPill: false });
    expect(readWidgetSettings({}).enabled).toBe(false);
  });
});
