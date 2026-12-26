import { describe, expect, it } from "vitest";
import { formatRate, networkName } from "./format";
import { HEADER_PX, mixerApps, MIXER_EMPTY_PX, MIXER_ROW_PX, SECTION_GAP_PX, SLIDER_ROW_PX, systemLayout, TILE_ROW_PX, tileColumns } from "./layout";
import { DEFAULT_SYSTEM_SETTINGS, readSystemSettings } from "./settings";
import { EMPTY_STATE } from "./status";
import type { AppAudio, SystemState } from "./types";

const LAPTOP: SystemState = {
  ...EMPTY_STATE,
  volume: { percent: 30, muted: false },
  brightness: 80,
  battery: { percent: 87, charging: true, plugged: true, health: 83 },
  wifi: { ssid: "Maison", signal: 90 },
};
const DESKTOP: SystemState = { ...EMPTY_STATE, volume: { percent: 30, muted: false } };
const app = (id: string, active: boolean): AppAudio => ({ id, name: id, percent: 100, muted: false, active, icon: null });

describe("system tab size", () => {
  it("fits a laptop exactly: header, two sliders, one line of four tiles", () => {
    const layout = systemLayout(LAPTOP, DEFAULT_SYSTEM_SETTINGS, "hardware", { mixer: 0, outputs: 1 }, 480);
    expect(layout.sliders).toEqual(["volume", "brightness"]);
    expect(layout.tiles).toEqual(["cpu", "memory", "battery", "network"]);
    expect(layout.columns).toBe(4);
    expect(layout.height).toBe(HEADER_PX + SECTION_GAP_PX + (2 * SLIDER_ROW_PX + 6) + SECTION_GAP_PX + TILE_ROW_PX);
  });

  it("shrinks when the PC has fewer things to show", () => {
    const desktop = systemLayout(DESKTOP, DEFAULT_SYSTEM_SETTINGS, "hardware", { mixer: 0, outputs: 1 }, 480);
    expect(desktop.sliders).toEqual(["volume"]);
    expect(desktop.tiles).toEqual(["cpu", "memory", "network"]);
    expect(desktop.height).toBeLessThan(systemLayout(LAPTOP, DEFAULT_SYSTEM_SETTINGS, "hardware", { mixer: 0, outputs: 1 }, 480).height);
  });

  it("drops the header and the tiles the user turned off", () => {
    const settings = { ...DEFAULT_SYSTEM_SETTINGS, showMixer: false, showOutputs: false, showPeak: false, showCpu: false, showMemory: false, showBattery: false, showNetwork: false };
    const layout = systemLayout(LAPTOP, settings, "mixer", { mixer: 3, outputs: 1 }, 480);
    expect(layout.view).toBe("hardware");
    expect(layout.header).toBe(false);
    expect(layout.height).toBe(2 * SLIDER_ROW_PX + 6);
  });

  it("wraps tiles evenly on a narrow island", () => {
    expect(tileColumns(4, 424)).toBe(4);
    expect(tileColumns(4, 300)).toBe(2);
    expect(tileColumns(3, 200)).toBe(2);
    expect(tileColumns(0, 424)).toBe(1);
  });

  it("sizes the mixer to its apps, five at most", () => {
    expect(systemLayout(LAPTOP, DEFAULT_SYSTEM_SETTINGS, "mixer", { mixer: 0, outputs: 1 }, 480).height).toBe(HEADER_PX + SECTION_GAP_PX + MIXER_EMPTY_PX);
    expect(systemLayout(LAPTOP, DEFAULT_SYSTEM_SETTINGS, "mixer", { mixer: 2, outputs: 1 }, 480).height).toBe(HEADER_PX + SECTION_GAP_PX + 2 * MIXER_ROW_PX + 2);
    // Every app gets its row: no scrolling inside the mixer.
    expect(systemLayout(LAPTOP, DEFAULT_SYSTEM_SETTINGS, "mixer", { mixer: 9, outputs: 1 }, 480).height).toBeGreaterThan(systemLayout(LAPTOP, DEFAULT_SYSTEM_SETTINGS, "mixer", { mixer: 5, outputs: 1 }, 480).height);
  });

  it("can hide silent apps", () => {
    const apps = [app("a", true), app("b", false)];
    expect(mixerApps(apps, true)).toHaveLength(2);
    expect(mixerApps(apps, false).map((a) => a.id)).toEqual(["a"]);
  });
});

describe("system wording", () => {
  it("formats network rates in bytes or bits", () => {
    expect(formatRate(0, "bytes")).toBe("0 o/s");
    expect(formatRate(11_856, "bytes")).toBe("12 Ko/s");
    expect(formatRate(4_578, "bytes")).toBe("4,6 Ko/s");
    expect(formatRate(1_200_000, "bytes")).toBe("1,2 Mo/s");
    expect(formatRate(12_000_000, "bits")).toBe("96 Mb/s");
  });

  it("names the connection", () => {
    expect(networkName({ kind: "ethernet", downBytesPerSec: 0, upBytesPerSec: 0 }, null)).toBe("Ethernet");
    expect(networkName({ kind: "wifi", downBytesPerSec: 0, upBytesPerSec: 0 }, { ssid: null, signal: 50 })).toBe("Wi-Fi");
    expect(networkName(null, { ssid: "Maison", signal: 50 })).toBe("Maison");
    expect(networkName({ kind: "offline", downBytesPerSec: 0, upBytesPerSec: 0 }, null)).toBe("Hors ligne");
  });

  it("reads the options with defaults", () => {
    expect(readSystemSettings({})).toEqual(DEFAULT_SYSTEM_SETTINGS);
    expect(readSystemSettings({ system: { showCpu: false, rateUnit: "bits", showPeak: "x" } })).toMatchObject({ showCpu: false, rateUnit: "bits", showPeak: true });
  });
});

describe("outputs view", () => {
  it("sizes to the outputs and can be turned off", () => {
    const outputs = systemLayout(LAPTOP, DEFAULT_SYSTEM_SETTINGS, "outputs", { mixer: 0, outputs: 3 }, 480);
    expect(outputs.height).toBe(HEADER_PX + SECTION_GAP_PX + 3 * 36 + 2 * 2);
    expect(systemLayout(LAPTOP, { ...DEFAULT_SYSTEM_SETTINGS, showOutputs: false }, "outputs", { mixer: 0, outputs: 3 }, 480).view).toBe("hardware");
  });
});
