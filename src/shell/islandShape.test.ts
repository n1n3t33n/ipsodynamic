import { describe, expect, it } from "vitest";
import { COMPACT_HEIGHT_PX, islandShape } from "./islandShape";

describe("islandShape", () => {
  it("keeps pills as capsules", () => {
    for (const mode of ["compact", "hover"] as const) {
      const shape = islandShape(mode, false, 200);
      expect(shape.radius).toBe(shape.height / 2);
    }
  });

  it("widens the compact pill when a module is active", () => {
    const idle = islandShape("compact", false, 200);
    const active = islandShape("compact", true, 200);
    expect(active.width).toBeGreaterThan(idle.width);
    expect(active.height).toBe(COMPACT_HEIGHT_PX);
  });

  it("uses the content height when expanded", () => {
    expect(islandShape("expanded", true, 236).height).toBe(236);
    expect(islandShape("expanded", false, 236).radius).toBeLessThan(236 / 2);
  });
});
