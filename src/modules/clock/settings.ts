import { useMemo } from "react";
import type { SettingsValues } from "../../core/settings/types";
import { useSettingsValues } from "../../shell/useSettings";
import type { ClockStyle } from "./clock";

/** Section of the overview's settings (`catalog::overview`). */
const SECTION = "overview";

export interface OverviewSettings {
  clockStyle: ClockStyle;
  showSeconds: boolean;
  showDate: boolean;
  showBattery: boolean;
  showNetwork: boolean;
  showWeather: boolean;
  /** The temperature next to the time in the closed island. */
  weatherInPill: boolean;
}

export const DEFAULT_OVERVIEW_SETTINGS: OverviewSettings = {
  clockStyle: "digital",
  showSeconds: false,
  showDate: true,
  showBattery: true,
  showNetwork: true,
  showWeather: false,
  weatherInPill: true,
};

type Flag = Exclude<keyof OverviewSettings, "clockStyle">;
const FLAGS: readonly Flag[] = ["showSeconds", "showDate", "showBattery", "showNetwork", "showWeather", "weatherInPill"];

export function readOverviewSettings(values: SettingsValues): OverviewSettings {
  const raw = values[SECTION] ?? {};
  const flags = Object.fromEntries(
    FLAGS.map((key) => {
      const value = raw[key];
      return [key, typeof value === "boolean" ? value : DEFAULT_OVERVIEW_SETTINGS[key]];
    }),
  ) as Record<Flag, boolean>;
  const clockStyle: ClockStyle = raw.clockStyle === "analog" ? "analog" : "digital";
  return { ...flags, clockStyle };
}

/** Controller: the overview's options, kept in sync with the settings window. */
export function useOverviewSettings(): OverviewSettings {
  const values = useSettingsValues();
  return useMemo(() => readOverviewSettings(values), [values]);
}
