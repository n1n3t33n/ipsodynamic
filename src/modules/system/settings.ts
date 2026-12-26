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
};

type Flag = Exclude<keyof SystemSettings, "rateUnit">;
const FLAGS: readonly Flag[] = ["showBrightness", "showPeak", "showCpu", "showMemory", "showBattery", "showNetwork", "showMixer", "mixerSilent"];

export function readSystemSettings(values: SettingsValues): SystemSettings {
  const raw = values[SECTION] ?? {};
  const flags = Object.fromEntries(
    FLAGS.map((key) => {
      const value = raw[key];
      return [key, typeof value === "boolean" ? value : DEFAULT_SYSTEM_SETTINGS[key]];
    }),
  ) as Record<Flag, boolean>;
  const rateUnit: RateUnit = raw.rateUnit === "bits" ? "bits" : "bytes";
  return { ...flags, rateUnit };
}

/** Controller: the system tab's options, kept in sync with the settings window. */
export function useSystemSettings(): SystemSettings {
  const values = useSettingsValues();
  return useMemo(() => readSystemSettings(values), [values]);
}
