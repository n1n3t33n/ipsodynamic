import { describe, expect, it } from "vitest";
import { reachEdge, toIslandRect } from "./geometry";

describe("toIslandRect", () => {
  it("maps a DOM box to an island rect", () => {
    expect(toIslandRect({ left: 160, top: 0, width: 200, height: 34 })).toEqual({
      x: 160,
      y: 0,
      width: 200,
      height: 34,
    });
  });

  it("returns null for empty or non-finite boxes", () => {
    expect(toIslandRect({ left: 0, top: 0, width: 0, height: 34 })).toBeNull();
    expect(toIslandRect({ left: Number.NaN, top: 0, width: 10, height: 10 })).toBeNull();
  });
});

describe("reachEdge", () => {
  it("stretches a floating island's hit area up to the top edge", () => {
    expect(reachEdge({ x: 160, y: 8, width: 200, height: 34 }, "top", 460)).toEqual({ x: 160, y: 0, width: 200, height: 42 });
  });

  it("leaves an island already at the edge unchanged", () => {
    expect(reachEdge({ x: 160, y: 0, width: 200, height: 34 }, "top", 460)).toEqual({ x: 160, y: 0, width: 200, height: 34 });
  });

  it("stretches down to the bottom edge for a bottom island", () => {
    expect(reachEdge({ x: 160, y: 418, width: 200, height: 34 }, "bottom", 460)).toEqual({ x: 160, y: 418, width: 200, height: 42 });
  });
});
