import { describe, expect, it } from "vitest";
import { DEFAULT_LAYOUT } from "./apps";
import { readAppsLayout } from "./settings";

describe("readAppsLayout", () => {
  it("reads the saved layout", () => {
    expect(readAppsLayout({ shortcuts: { columns: 7, showLabels: false } })).toEqual({ columns: 7, showLabels: false });
  });

  it("keeps the defaults for missing or wrong values and clamps the columns", () => {
    expect(readAppsLayout({})).toEqual(DEFAULT_LAYOUT);
    expect(readAppsLayout({ shortcuts: { columns: "7", showLabels: 1 } })).toEqual(DEFAULT_LAYOUT);
    expect(readAppsLayout({ shortcuts: { columns: 40 } }).columns).toBe(8);
    expect(readAppsLayout({ shortcuts: { columns: 1.2 } }).columns).toBe(4);
  });
});
