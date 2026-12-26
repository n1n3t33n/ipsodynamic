/**
 * Short alerts of the closed island, like the Dynamic Island's: charger plugged or unplugged,
 * battery getting low, camera or microphone starting, Caps Lock. Pure: decided from two successive system states.
 */
import type { SystemSettings } from "./settings";
import type { SystemState } from "./types";

export type AlertKind = "charging" | "unplugged" | "lowBattery" | "cameraOn" | "microphoneOn" | "capsOn" | "capsOff";

export interface SystemAlert {
  kind: AlertKind;
  /** Battery percent for the battery alerts. */
  percent?: number;
  /** Apps that just started using the camera or the microphone. */
  apps?: string[];
}

/** Apps in `after` that were not in `before`. */
const newcomers = (before: readonly string[], after: readonly string[]): string[] => after.filter((app) => !before.includes(app));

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
  if (settings.alertPrivacy) {
    const camera = newcomers(before.camera, after.camera);
    if (camera.length > 0) return { kind: "cameraOn", apps: camera };
    const microphone = newcomers(before.microphone, after.microphone);
    if (microphone.length > 0) return { kind: "microphoneOn", apps: microphone };
  }
  if (settings.alertCapsLock && before.capsLock !== after.capsLock) {
    return { kind: after.capsLock ? "capsOn" : "capsOff" };
  }
  return null;
}

export function alertText(alert: SystemAlert): string {
  const percent = alert.percent === undefined ? "" : ` · ${alert.percent} %`;
  const apps = alert.apps && alert.apps.length > 0 ? ` · ${alert.apps.join(", ")}` : "";
  switch (alert.kind) {
    case "charging":
      return `En charge${percent}`;
    case "unplugged":
      return `Sur batterie${percent}`;
    case "lowBattery":
      return `Batterie faible${percent}`;
    case "cameraOn":
      return `Caméra${apps}`;
    case "microphoneOn":
      return `Micro${apps}`;
    case "capsOn":
      return "Verr. Maj activé";
    case "capsOff":
      return "Verr. Maj désactivé";
  }
}

export type AlertTone = "success" | "warning" | "danger" | "neutral";

const TONES: Partial<Record<AlertKind, AlertTone>> = {
  charging: "success",
  cameraOn: "success",
  microphoneOn: "warning",
  lowBattery: "danger",
};

/** Camera green and microphone orange, like the privacy dots. */
export function alertTone(kind: AlertKind): AlertTone {
  return TONES[kind] ?? "neutral";
}
