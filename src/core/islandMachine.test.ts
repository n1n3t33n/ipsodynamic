import { describe, expect, it } from "vitest";
import { nextMode, needsCollapseTimer } from "./islandMachine";

describe("nextMode", () => {
  it("peeks on hover and closes when the pointer leaves", () => {
    expect(nextMode("compact", "pointerEnter")).toBe("hover");
    expect(nextMode("compact", "pointerEnter", true)).toBe("expanded");
    expect(nextMode("hover", "pointerLeave")).toBe("compact");
  });

  it("opens on click and toggles back to hover", () => {
    expect(nextMode("hover", "click")).toBe("expanded");
    expect(nextMode("compact", "click")).toBe("expanded");
    expect(nextMode("expanded", "click")).toBe("hover");
  });

  it("stays open while the pointer comes and goes", () => {
    expect(nextMode("expanded", "pointerLeave")).toBe("expanded");
    expect(nextMode("expanded", "pointerEnter")).toBe("expanded");
  });

  it("closes an open island on collapse only", () => {
    expect(nextMode("expanded", "collapse")).toBe("compact");
    expect(nextMode("hover", "collapse")).toBe("hover");
    expect(nextMode("compact", "collapse")).toBe("compact");
  });
});

describe("needsCollapseTimer", () => {
  it("runs only for an open island without the pointer", () => {
    expect(needsCollapseTimer("expanded", false)).toBe(true);
    expect(needsCollapseTimer("expanded", true)).toBe(false);
    expect(needsCollapseTimer("hover", false)).toBe(false);
  });
});
