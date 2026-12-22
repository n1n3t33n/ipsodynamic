import { describe, expect, it } from "vitest";
import { ago } from "./time";

describe("ago", () => {
  it("tells how long ago something happened", () => {
    const now = 10_000_000;
    expect(ago(now - 5_000, now)).toBe("à l'instant");
    expect(ago(now - 50_000, now)).toBe("il y a 1 min");
    expect(ago(now - 3 * 60_000, now)).toBe("il y a 3 min");
    expect(ago(now - 2 * 3_600_000, now)).toBe("il y a 2 h");
    expect(ago(now - 3 * 86_400_000, now)).toBe("il y a 3 j");
    expect(ago(now + 5_000, now)).toBe("à l'instant");
  });
});
