import { describe, expect, it } from "vitest";
import { clampStep, TOUR_STEPS } from "./tour";

describe("tour", () => {
  it("has seven steps and keeps the index inside them", () => {
    expect(TOUR_STEPS).toHaveLength(7);
    expect(clampStep(-1)).toBe(0);
    expect(clampStep(99)).toBe(6);
    expect(clampStep(3)).toBe(3);
  });
});
