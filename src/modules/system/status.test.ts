import { describe, expect, it } from "vitest";
import { batteryLabel, batteryLevel, EMPTY_STATE, hasAnyStatus, setVolumeAction, volumeLevel, wifiLabel, wifiLevel } from "./status";

describe("system status", () => {
  it("knows when there is nothing to show", () => {
    expect(hasAnyStatus(EMPTY_STATE)).toBe(false);
    expect(hasAnyStatus({ ...EMPTY_STATE, brightness: 40 })).toBe(true);
  });

  it("labels the battery", () => {
    expect(batteryLabel({ percent: 76, charging: true, plugged: true, health: null })).toBe("76 % · en charge");
    expect(batteryLabel({ percent: 100, charging: false, plugged: true, health: null })).toBe("100 % · branché");
    expect(batteryLabel({ percent: 30, charging: false, plugged: false, health: null })).toBe("30 %");
  });

  it("labels Wi-Fi with or without a visible network name", () => {
    expect(wifiLabel({ ssid: "MaBox", signal: 80 })).toBe("MaBox · 80 %");
    expect(wifiLabel({ ssid: null, signal: 55 })).toBe("Wi-Fi · 55 %");
  });

  it("clamps slider values before sending them", () => {
    expect(setVolumeAction(42.6)).toEqual({ type: "setVolume", percent: 43 });
    expect(setVolumeAction(-3)).toEqual({ type: "setVolume", percent: 0 });
    expect(setVolumeAction(180)).toEqual({ type: "setVolume", percent: 100 });
    expect(setVolumeAction(Number.NaN)).toEqual({ type: "setVolume", percent: 0 });
  });
});

describe("status levels", () => {
  it("maps volume to a speaker glyph", () => {
    expect(volumeLevel(50, true)).toBe("muted");
    expect(volumeLevel(0, false)).toBe("muted");
    expect(volumeLevel(10, false)).toBe("low");
    expect(volumeLevel(50, false)).toBe("mid");
    expect(volumeLevel(90, false)).toBe("high");
  });

  it("maps battery and Wi-Fi to their glyphs", () => {
    expect(batteryLevel({ percent: 10, charging: true, plugged: true, health: null })).toBe("charging");
    expect(batteryLevel({ percent: 15, charging: false, plugged: false, health: null })).toBe("low");
    expect(batteryLevel({ percent: 50, charging: false, plugged: false, health: null })).toBe("mid");
    expect(batteryLevel({ percent: 95, charging: false, plugged: true, health: null })).toBe("full");
    expect([wifiLevel(10), wifiLevel(50), wifiLevel(90)]).toEqual(["weak", "fair", "strong"]);
  });
});
