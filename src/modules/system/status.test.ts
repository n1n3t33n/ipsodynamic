import { describe, expect, it } from "vitest";
import { batteryLabel, EMPTY_STATE, hasAnyStatus, setVolumeAction, wifiLabel } from "./status";

describe("system status", () => {
  it("knows when there is nothing to show", () => {
    expect(hasAnyStatus(EMPTY_STATE)).toBe(false);
    expect(hasAnyStatus({ ...EMPTY_STATE, brightness: 40 })).toBe(true);
  });

  it("labels the battery", () => {
    expect(batteryLabel({ percent: 76, charging: true, plugged: true })).toBe("76 % · en charge");
    expect(batteryLabel({ percent: 100, charging: false, plugged: true })).toBe("100 % · branché");
    expect(batteryLabel({ percent: 30, charging: false, plugged: false })).toBe("30 %");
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
