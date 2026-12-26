import { describe, expect, it } from "vitest";
import type { IslandContent } from "./contents";
import { pillContent, pillIndicators, widensPill, type PillSettings } from "./pill";

const ALL_ON: PillSettings = {
  showTime: true,
  showMedia: true,
  showVisualizer: true,
  showNotifications: true,
  showSystem: true,
  showTimers: true,
  showAgents: true,
  showPrivacy: true,
};

const content = (id: string, priority: number, extra: Partial<IslandContent> = {}): IslandContent => ({
  id,
  priority,
  badge: id,
  panel: null,
  panelHeight: 10,
  tab: "overview",
  ...extra,
});

const media = content("media", 50, { pill: "media" });
const clock = content("clock", -1, { pill: "time", narrow: true });
const drop = content("drop", 110);

describe("pill content", () => {
  it("shows the most important allowed badge", () => {
    expect(pillContent([media, clock], ALL_ON)?.id).toBe("media");
  });

  it("skips the items turned off and falls back to the next one", () => {
    expect(pillContent([media, clock], { ...ALL_ON, showMedia: false })?.id).toBe("clock");
    expect(pillContent([media, clock], { ...ALL_ON, showMedia: false, showTime: false })).toBeUndefined();
  });

  it("always shows untagged contents such as the drop hint", () => {
    const off = Object.fromEntries(Object.keys(ALL_ON).map((k) => [k, false])) as unknown as PillSettings;
    expect(pillContent([drop, media], off)?.id).toBe("drop");
  });

  it("keeps the resting width for a narrow badge only", () => {
    expect(widensPill(media)).toBe(true);
    expect(widensPill(clock)).toBe(false);
    expect(widensPill(undefined)).toBe(false);
  });
});

describe("pill indicators", () => {
  it("keeps the contents with a mark, unless turned off", () => {
    const dots = content("system", 5, { indicator: "dot" });
    expect(pillIndicators([media, dots, clock], ALL_ON)).toEqual([dots]);
    expect(pillIndicators([media, dots], { ...ALL_ON, showPrivacy: false })).toEqual([]);
    expect(pillIndicators([media, content("x", 1, { indicator: null })], ALL_ON)).toEqual([]);
  });
});
