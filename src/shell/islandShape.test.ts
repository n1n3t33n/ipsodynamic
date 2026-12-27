import { describe, expect, it } from "vitest";
import { cornerRadii, islandGap, islandShape, LINE_HEIGHT_PX } from "./islandShape";
import { DEFAULT_SHELL_SETTINGS } from "./shellSettings";

const g = DEFAULT_SHELL_SETTINGS.island;

describe("islandShape", () => {
  it("stands the closed pill up on a side edge, keeps the open island as is", () => {
    const flat = islandShape("compact", true, 200, g);
    expect(islandShape("compact", true, 200, g, false, true)).toEqual({ width: flat.height, height: flat.width, radius: flat.radius });
    expect(islandShape("expanded", true, 236, g, false, true)).toEqual(islandShape("expanded", true, 236, g));
  });

  it("keeps pills as capsules", () => {
    for (const mode of ["compact", "hover"] as const) {
      const shape = islandShape(mode, false, 200, g);
      expect(shape.radius).toBe(shape.height / 2);
    }
  });

  it("widens the compact pill when a module is active", () => {
    expect(islandShape("compact", true, 200, g).width).toBe(g.activeWidth);
    expect(islandShape("compact", false, 200, g).width).toBe(g.idleWidth);
  });

  it("shrinks an empty closed island to a line only when asked, and only at rest", () => {
    const line = { ...g, idleStyle: "line" as const };
    expect(islandShape("compact", false, 200, line, true).height).toBe(LINE_HEIGHT_PX);
    expect(islandShape("compact", false, 200, line, false).height).toBe(g.pillHeight);
    expect(islandShape("compact", false, 200, g, true).height).toBe(g.pillHeight);
    expect(islandShape("hover", false, 200, line, true).height).toBe(g.hoverHeight);
  });

  it("never shrinks on hover below the pill it grows from", () => {
    const custom = { ...g, activeWidth: 400, hoverWidth: 300, hoverHeight: 30, pillHeight: 40 };
    const hover = islandShape("hover", true, 200, custom);
    expect(hover.width).toBe(400);
    expect(hover.height).toBe(40);
  });

  it("uses the content height and the chosen radius when expanded", () => {
    expect(islandShape("expanded", true, 236, g)).toEqual({ width: g.expandedWidth, height: 236, radius: g.openRadius });
    expect(islandShape("expanded", true, 40, { ...g, openRadius: 40 }).radius).toBe(20);
  });

  it("rounds the top corners and floats only as a capsule", () => {
    const shape = islandShape("compact", false, 200, g);
    const r = shape.radius;
    expect(cornerRadii(shape, { ...g, style: "capsule" }, "left")).toEqual({ topLeft: r, topRight: r, bottomLeft: r, bottomRight: r });
    expect(cornerRadii(shape, { ...g, style: "notch" }, "top")).toEqual({ topLeft: 0, topRight: 0, bottomLeft: r, bottomRight: r });
    expect(cornerRadii(shape, { ...g, style: "notch" }, "bottom")).toEqual({ topLeft: r, topRight: r, bottomLeft: 0, bottomRight: 0 });
    expect(cornerRadii(shape, { ...g, style: "notch" }, "left")).toEqual({ topLeft: 0, topRight: r, bottomLeft: 0, bottomRight: r });
    expect(cornerRadii(shape, { ...g, style: "notch" }, "right")).toEqual({ topLeft: r, topRight: 0, bottomLeft: r, bottomRight: 0 });
    expect(islandGap({ ...g, style: "capsule", topGap: 10 })).toBe(10);
    expect(islandGap({ ...g, style: "notch", topGap: 10 })).toBe(0);
  });
});
