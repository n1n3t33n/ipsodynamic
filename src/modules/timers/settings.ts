import { useMemo } from "react";
import type { SettingsValues } from "../../core/settings/types";
import { useSettingsValues } from "../../shell/useSettings";

/** Section of the timers module's settings (`modules::timers::settings_section`). */
const SECTION = "timers";

export interface TimerSettings {
  workMinutes: number;
  breakMinutes: number;
  autoBreak: boolean;
  customMinutes: number;
  chime: boolean;
  /** 0-1. */
  chimeVolume: number;
  alertSeconds: number;
}

export const DEFAULT_TIMER_SETTINGS: TimerSettings = {
  workMinutes: 25,
  breakMinutes: 5,
  autoBreak: true,
  customMinutes: 10,
  chime: true,
  chimeVolume: 0.6,
  alertSeconds: 12,
};

const number = (value: unknown, min: number, max: number, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const bool = (value: unknown, fallback: boolean): boolean => (typeof value === "boolean" ? value : fallback);

export function readTimerSettings(values: SettingsValues): TimerSettings {
  const raw = values[SECTION] ?? {};
  const d = DEFAULT_TIMER_SETTINGS;
  return {
    workMinutes: number(raw.workMinutes, 5, 90, d.workMinutes),
    breakMinutes: number(raw.breakMinutes, 1, 30, d.breakMinutes),
    autoBreak: bool(raw.autoBreak, d.autoBreak),
    customMinutes: number(raw.customMinutes, 1, 180, d.customMinutes),
    chime: bool(raw.chime, d.chime),
    chimeVolume: number(raw.chimeVolume, 5, 100, d.chimeVolume * 100) / 100,
    alertSeconds: number(raw.alertSeconds, 3, 60, d.alertSeconds),
  };
}

/** Controller: the timers settings, kept in sync with the settings window. */
export function useTimerSettings(): TimerSettings {
  const values = useSettingsValues();
  return useMemo(() => readTimerSettings(values), [values]);
}
