/** Overview indicators (pure: no React). */
import type { Battery } from "../system/types";

/** Low enough to colour the ring as a warning. */
export const LOW_BATTERY_PERCENT = 20;

export type BatteryTone = "charging" | "low" | "normal";

export function batteryTone(battery: Battery): BatteryTone {
  if (battery.charging) return "charging";
  return battery.percent <= LOW_BATTERY_PERCENT ? "low" : "normal";
}
