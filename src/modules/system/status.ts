import type { Battery, SystemAction, SystemState, Wifi } from "./types";

/** How long the island shows a volume/brightness change. */
export const OSD_VISIBLE_MS = 1600;
/** An OSD outranks music and working agents, but not an agent waiting for you. */
export const OSD_PRIORITY = 90;
/** The status row stays at the bottom of the expanded island. */
export const STATUS_PRIORITY = 1;

export const EMPTY_STATE: SystemState = { volume: null, brightness: null, battery: null, wifi: null };

export function hasAnyStatus(state: SystemState): boolean {
  return state.volume !== null || state.brightness !== null || state.battery !== null || state.wifi !== null;
}

export function batteryLabel(battery: Battery): string {
  const suffix = battery.charging ? " · en charge" : battery.plugged ? " · branché" : "";
  return `${battery.percent} %${suffix}`;
}

export function wifiLabel(wifi: Wifi): string {
  return wifi.ssid ? `${wifi.ssid} · ${wifi.signal} %` : `Wi-Fi · ${wifi.signal} %`;
}

/** Slider value → action; the value is clamped and rounded before leaving the UI. */
export function setVolumeAction(value: number): SystemAction {
  const percent = Number.isFinite(value) ? Math.round(Math.min(100, Math.max(0, value))) : 0;
  return { type: "setVolume", percent };
}

export type VolumeLevel = "muted" | "low" | "mid" | "high";
export type BatteryLevel = "charging" | "low" | "mid" | "full";
export type WifiLevel = "weak" | "fair" | "strong";

const LOW_VOLUME = 34;
const MID_VOLUME = 67;
const LOW_BATTERY = 20;
const FULL_BATTERY = 80;
const WEAK_WIFI = 34;
const FAIR_WIFI = 67;

/** Which speaker glyph a volume shows. */
export function volumeLevel(percent: number, muted: boolean): VolumeLevel {
  if (muted || percent === 0) return "muted";
  return percent < LOW_VOLUME ? "low" : percent < MID_VOLUME ? "mid" : "high";
}

export function batteryLevel(battery: Battery): BatteryLevel {
  if (battery.charging) return "charging";
  return battery.percent <= LOW_BATTERY ? "low" : battery.percent >= FULL_BATTERY ? "full" : "mid";
}

export function wifiLevel(signal: number): WifiLevel {
  return signal < WEAK_WIFI ? "weak" : signal < FAIR_WIFI ? "fair" : "strong";
}
