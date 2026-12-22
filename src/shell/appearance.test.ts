import { describe, expect, it } from "vitest";
import { DEFAULT_APPEARANCE, parseAppearance } from "./appearance";

describe("parseAppearance", () => {
  it("keeps valid values", () => {
    expect(parseAppearance({ material: "glass", accent: "artwork", motion: "reduced" })).toEqual({
      material: "glass",
      accent: "artwork",
      motion: "reduced",
    });
  });

  it("replaces unknown or missing values with the defaults", () => {
    expect(parseAppearance({ material: "neon" })).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance(null)).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance("glass")).toEqual(DEFAULT_APPEARANCE);
  });
});
