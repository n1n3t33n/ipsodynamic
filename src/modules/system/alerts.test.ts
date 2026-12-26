import { describe, expect, it } from "vitest";
import { alertText, alertTone, systemAlert } from "./alerts";
import { outputIcon } from "./format";
import { DEFAULT_SYSTEM_SETTINGS } from "./settings";
import { EMPTY_STATE } from "./status";
import type { Battery, SystemState } from "./types";

const battery = (percent: number, plugged: boolean): Battery => ({ percent, charging: plugged, plugged, health: null });
const on = (b: Battery | null, capsLock = false): SystemState => ({ ...EMPTY_STATE, battery: b, capsLock });

describe("closed-island alerts", () => {
  it("announces the charger", () => {
    expect(systemAlert(on(battery(50, false)), on(battery(50, true)), DEFAULT_SYSTEM_SETTINGS)).toEqual({ kind: "charging", percent: 50 });
    expect(systemAlert(on(battery(50, true)), on(battery(50, false)), DEFAULT_SYSTEM_SETTINGS)).toEqual({ kind: "unplugged", percent: 50 });
  });

  it("warns once when the battery crosses the threshold, not while charging", () => {
    expect(systemAlert(on(battery(21, false)), on(battery(20, false)), DEFAULT_SYSTEM_SETTINGS)?.kind).toBe("lowBattery");
    expect(systemAlert(on(battery(20, false)), on(battery(19, false)), DEFAULT_SYSTEM_SETTINGS)).toBeNull();
    expect(systemAlert(on(battery(21, true)), on(battery(20, true)), DEFAULT_SYSTEM_SETTINGS)).toBeNull();
    expect(systemAlert(on(battery(31, false)), on(battery(30, false)), { ...DEFAULT_SYSTEM_SETTINGS, lowBatteryAt: 30 })?.kind).toBe("lowBattery");
  });

  it("follows Caps Lock and respects the switches", () => {
    expect(systemAlert(on(null), on(null, true), DEFAULT_SYSTEM_SETTINGS)).toEqual({ kind: "capsOn" });
    expect(systemAlert(on(null, true), on(null), DEFAULT_SYSTEM_SETTINGS)).toEqual({ kind: "capsOff" });
    expect(systemAlert(on(null), on(null, true), { ...DEFAULT_SYSTEM_SETTINGS, alertCapsLock: false })).toBeNull();
    expect(systemAlert(on(battery(50, false)), on(battery(50, true)), { ...DEFAULT_SYSTEM_SETTINGS, alertCharging: false })).toBeNull();
  });

  it("words and colours them", () => {
    expect(alertText({ kind: "charging", percent: 87 })).toBe("En charge · 87 %");
    expect(alertText({ kind: "capsOn" })).toBe("Verr. Maj activé");
    expect(alertTone("lowBattery")).toBe("danger");
    expect(alertTone("charging")).toBe("success");
  });

  it("guesses a headphone output from its name", () => {
    expect(outputIcon("Casque (WH-1000XM4)")).toBe("headphones");
    expect(outputIcon("Haut-parleurs (Realtek(R) Audio)")).toBe("speaker");
  });
});

describe("privacy dots", () => {
  it("lists the devices in use and who uses them", async () => {
    const { devicesInUse, privacyText } = await import("./privacy");
    const state: SystemState = { ...EMPTY_STATE, camera: ["Zoom"], microphone: ["Zoom", "Teams"] };
    expect(devicesInUse(state)).toEqual(["camera", "microphone"]);
    expect(devicesInUse(EMPTY_STATE)).toEqual([]);
    expect(privacyText("camera", state)).toBe("Caméra utilisée par Zoom");
    expect(privacyText("microphone", state)).toBe("Micro utilisé par Zoom, Teams");
  });
});
