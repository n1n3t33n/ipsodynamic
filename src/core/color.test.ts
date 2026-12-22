import { describe, expect, it } from "vitest";
import { dominantColor, readableAccent } from "./color";

const px = (...colors: [number, number, number, number][]) => colors.flat();

describe("dominantColor", () => {
  it("prefers the vivid colour over a larger grey area", () => {
    const grey: [number, number, number, number] = [120, 120, 120, 255];
    const red: [number, number, number, number] = [220, 30, 40, 255];
    expect(dominantColor(px(grey, grey, grey, red, red))).toEqual({ r: 220, g: 30, b: 40 });
  });

  it("ignores transparent pixels and returns null for an empty image", () => {
    expect(dominantColor(px([0, 0, 255, 0]))).toBeNull();
    expect(dominantColor([])).toBeNull();
  });
});

describe("readableAccent", () => {
  it("lifts a dark colour and keeps its hue", () => {
    expect(readableAccent({ r: 40, g: 0, b: 0 })).toBe("hsl(0 100% 55%)");
  });

  it("tones down a near-white colour", () => {
    expect(readableAccent({ r: 255, g: 250, b: 250 })).toMatch(/ 78%\)$/);
  });
});
