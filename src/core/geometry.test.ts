import { describe, expect, it } from "vitest";
import { toIslandRect } from "./geometry";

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

