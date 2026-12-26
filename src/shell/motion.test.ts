import { describe, expect, it } from "vitest";
import { morphTransition, motionPrefs, panelVariants, swapVariants } from "./motion";
import { DEFAULT_SHELL_SETTINGS } from "./shellSettings";

const base = DEFAULT_SHELL_SETTINGS.motion;

describe("motion", () => {
  it("a faster speed shortens the spring and the stagger", () => {
    const fast = motionPrefs({ ...base, speed: 2 }, "full");
    const normal = motionPrefs(base, "full");
    expect(fast.springDuration).toBeCloseTo(normal.springDuration / 2);
    expect(fast.stagger).toBeCloseTo(normal.stagger / 2);
  });

  it("a ready-made style overrides the sliders", () => {
    const snappy = motionPrefs({ ...base, preset: "snappy", springDuration: 0.8, bounce: 0.4 }, "full");
    expect(snappy.springDuration).toBeLessThan(base.springDuration);
    expect(motionPrefs({ ...base, preset: "smooth" }, "full").bounce).toBe(0);
    expect(motionPrefs({ ...base, preset: "elastic" }, "full").bounce).toBeGreaterThan(base.bounce);
  });

  it("uses the chosen spring when motion is full", () => {
    const t = morphTransition(motionPrefs({ ...base, preset: "custom", springDuration: 0.5, bounce: 0.3 }, "full"));
    expect(t).toMatchObject({ type: "spring", visualDuration: 0.5, bounce: 0.3 });
  });

  it("drops springs and movement when reduced, and everything when off", () => {
    expect(morphTransition(motionPrefs(base, "reduced"))).not.toHaveProperty("type");
    expect(morphTransition(motionPrefs(base, "off"))).toEqual({ duration: 0 });
    expect(swapVariants(motionPrefs(base, "reduced")).initial).toEqual({ opacity: 0 });
  });

  it("can switch the blur off", () => {
    const v = swapVariants(motionPrefs({ ...base, contentBlur: false }, "full"));
    expect(v.initial).not.toHaveProperty("filter");
  });

  it("staggers panels by the chosen delay", () => {
    const shown = panelVariants(motionPrefs({ ...base, stagger: 0.1 }, "full")).shown as (i: number) => { transition: { delay: number } };
    expect(shown(2).transition.delay - shown(0).transition.delay).toBeCloseTo(0.2);
  });
});
