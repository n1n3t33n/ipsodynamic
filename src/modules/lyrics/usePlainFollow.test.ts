import { describe, expect, it } from "vitest";
import { followOffset } from "./usePlainFollow";

describe("followOffset", () => {
  it("starts at the top and ends at the bottom", () => {
    expect(followOffset(0, 600, 110)).toBe(0);
    expect(followOffset(1, 600, 110)).toBe(490);
  });

  it("keeps the matching part in the middle", () => {
    expect(followOffset(0.5, 600, 100)).toBe(250);
  });

  it("never scrolls a text that fits", () => {
    expect(followOffset(0.7, 80, 110)).toBe(0);
  });
});
