/**
 * Short alerts of the closed island, like the Dynamic Island's: charger plugged or unplugged,
 * battery getting low, Caps Lock. Pure: decided from two successive system states.
 */
import type { SystemSettings } from "./settings";
import type { SystemState } from "./types";

export type AlertKind = "charging" | "unplugged" | "lowBattery" | "capsOn" | "capsOff";

export interface SystemAlert {
  kind: AlertKind;
  /** Battery percent for the battery alerts. */
  percent?: number;
}

/** Alerts outrank the volume OSD for their short life, not an agent waiting for you. */
export const ALERT_PRIORITY = 92;
export const ALERT_VISIBLE_MS = 2600;

/** What changed between two readings deserves an alert, the most useful first. The caller
 *  never passes the empty state from before the first reading. */
export function systemAlert(before: SystemState, after: SystemState, settings: SystemSettings): SystemAlert | null {
  const [was, now] = [before.battery, after.battery];
  if (was && now) {
    if (settings.alertCharging && !was.plugged && now.plugged) return { kind: "charging", percent: now.percent };
    if (settings.alertCharging && was.plugged && !now.plugged) return { kind: "unplugged", percent: now.percent };
    const crossed = was.percent > settings.lowBatteryAt && now.percent <= settings.lowBatteryAt;
    if (settings.alertLowBattery && crossed && !now.plugged) return { kind: "lowBattery", percent: now.percent };
  }
  if (settings.alertCapsLock && before.capsLock !== after.capsLock) {
    return { kind: after.capsLock ? "capsOn" : "capsOff" };
  }
  return null;
}

export function alertText(alert: SystemAlert): string {
  const percent = alert.percent === undefined ? "" : ` · ${alert.percent} %`;
  switch (alert.kind) {
    case "charging":
      return `En charge${percent}`;
    case "unplugged":
      return `Sur batterie${percent}`;
    case "lowBattery":
      return `Batterie faible${percent}`;
    case "capsOn":
      return "Verr. Maj activé";
    case "capsOff":
      return "Verr. Maj désactivé";
  }
}

export type AlertTone = "success" | "danger" | "neutral";

export function alertTone(kind: AlertKind): AlertTone {
  return kind === "charging" ? "success" : kind === "lowBattery" ? "danger" : "neutral";
}
