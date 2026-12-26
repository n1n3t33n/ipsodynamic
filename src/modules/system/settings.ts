import { useMemo } from "react";
import type { SettingsValues } from "../../core/settings/types";
import { useSettingsValues } from "../../shell/useSettings";

/** Section of the system module's settings (`modules::system::settings_section`). */
const SECTION = "system";

export type RateUnit = "bytes" | "bits";

export interface SystemSettings {
  showBrightness: boolean;
  showPeak: boolean;
  showCpu: boolean;
  showMemory: boolean;
  showBattery: boolean;
  showNetwork: boolean;
  rateUnit: RateUnit;
  showMixer: boolean;
  mixerSilent: boolean;
  mixerIcons: boolean;
  showOutputs: boolean;
  alertCharging: boolean;
  alertLowBattery: boolean;
  /** Percent at or below which the battery alert shows. */
  lowBatteryAt: number;
  alertCapsLock: boolean;
  alertPrivacy: boolean;
}

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  showBrightness: true,
  showPeak: true,
  showCpu: true,
  showMemory: true,
  showBattery: true,
  showNetwork: true,
  rateUnit: "bytes",
  showMixer: true,
  mixerSilent: true,
  mixerIcons: false,
  showOutputs: true,
  alertCharging: true,
  alertLowBattery: true,
  lowBatteryAt: 20,
  alertCapsLock: true,
  alertPrivacy: true,
};

type Flag = Exclude<keyof SystemSettings, "rateUnit" | "lowBatteryAt">;
const FLAGS: readonly Flag[] = [
  "showBrightness",
  "showPeak",
  "showCpu",
  "showMemory",
  "showBattery",
  "showNetwork",
  "showMixer",
  "mixerSilent",
  "mixerIcons",
  "showOutputs",
  "alertCharging",
  "alertLowBattery",
  "alertCapsLock",
  "alertPrivacy",
];
const LOW_BATTERY_RANGE = [5, 30] as const;

export function readSystemSettings(values: SettingsValues): SystemSettings {
  const raw = values[SECTION] ?? {};
  const flags = Object.fromEntries(
    FLAGS.map((key) => {
      const value = raw[key];
      return [key, typeof value === "boolean" ? value : DEFAULT_SYSTEM_SETTINGS[key]];
    }),
  ) as Record<Flag, boolean>;
  const rateUnit: RateUnit = raw.rateUnit === "bits" ? "bits" : "bytes";
  const low = typeof raw.lowBatteryAt === "number" && Number.isFinite(raw.lowBatteryAt) ? raw.lowBatteryAt : DEFAULT_SYSTEM_SETTINGS.lowBatteryAt;
  const lowBatteryAt = Math.min(LOW_BATTERY_RANGE[1], Math.max(LOW_BATTERY_RANGE[0], Math.round(low)));
  return { ...flags, rateUnit, lowBatteryAt };
}

/** Controller: the system tab's options, kept in sync with the settings window. */
export function useSystemSettings(): SystemSettings {
  const values = useSettingsValues();
  return useMemo(() => readSystemSettings(values), [values]);
}
