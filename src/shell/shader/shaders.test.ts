import { describe, expect, it } from "vitest";
import { BACKGROUND_IDS, fragmentSource, HEADER_LINES, readableError } from "./shaders";

describe("shader backgrounds", () => {
  it("builds a full fragment shader for every preset", () => {
    for (const id of BACKGROUND_IDS.filter((b) => b !== "none" && b !== "custom")) {
      const source = fragmentSource(id, "");
      expect(source).toContain("#version 300 es");
      expect(source).toContain("vec3 shade(");
      expect(source).toContain("void main()");
    }
  });

  it("draws nothing for none or an empty custom shader", () => {
    expect(fragmentSource("none", "x")).toBeNull();
    expect(fragmentSource("custom", "   ")).toBeNull();
    expect(fragmentSource("custom", "vec3 shade(vec2 uv, float t) { return vec3(uv, 0.0); }")).toContain("return vec3(uv, 0.0)");
  });

  it("reports errors at the line of the user's code", () => {
    expect(readableError(`ERROR: 0:${HEADER_LINES + 3}: 'foo' : undeclared identifier\n`)).toBe("ligne 3 : 'foo' : undeclared identifier");
    expect(readableError("link failed")).toBe("link failed");
  });
});
