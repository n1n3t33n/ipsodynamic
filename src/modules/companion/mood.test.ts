import { describe, expect, it } from "vitest";
import { moodFor } from "./mood";
import { signalsOf } from "./useCompanion";
import type { IslandContent } from "../../shell/contents";

const content = (id: string, signal?: IslandContent["signal"]): IslandContent => ({ id, priority: 0, badge: null, panel: null, panelHeight: 0, tab: "overview", signal });

describe("companion mood", () => {
  it("a pat wins over everything", () => {
    expect(moodFor({ signals: ["alert", "music"], petted: true, hour: 3 })).toBe("happy");
  });

  it("an alert comes before music, music before a timer", () => {
    expect(moodFor({ signals: ["timer", "music", "alert"], petted: false, hour: 12 })).toBe("alarm");
    expect(moodFor({ signals: ["timer", "music"], petted: false, hour: 12 })).toBe("dance");
    expect(moodFor({ signals: ["timer"], petted: false, hour: 12 })).toBe("focus");
  });

  it("dozes late at night when nothing happens, rests otherwise", () => {
    expect(moodFor({ signals: [], petted: false, hour: 23 })).toBe("sleepy");
    expect(moodFor({ signals: [], petted: false, hour: 5 })).toBe("sleepy");
    expect(moodFor({ signals: [], petted: false, hour: 6 })).toBe("idle");
  });

  it("collects each module's signal once", () => {
    expect(signalsOf([content("a", "music"), content("b"), content("c", "music"), content("d", "timer")])).toEqual(["music", "timer"]);
  });
});
