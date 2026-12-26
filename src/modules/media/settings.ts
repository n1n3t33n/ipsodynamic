import { useMemo } from "react";
import type { SettingsValues } from "../../core/settings/types";
import type { CoverBackdrop } from "../../shell/Island";
import { useSettingsValues } from "../../shell/useSettings";

/** Section of the media module's settings (`modules::media::settings_section`). */
const SECTION = "media";

export type BarStyle = "glow" | "wave" | "bars" | "segments";
const BAR_STYLES: readonly BarStyle[] = ["glow", "wave", "bars", "segments"];

export interface MediaSettings {
  barStyle: BarStyle;
  /** Blurred cover behind the open island. */
  backdrop: boolean;
  /** 0-1. */
  backdropIntensity: number;
  /** 1 = the cover's own colours. */
  backdropSaturation: number;
  /** A button that moves to the next audio output. */
  outputSwitch: boolean;
}

export const DEFAULT_MEDIA_SETTINGS: MediaSettings = {
  barStyle: "glow",
  backdrop: true,
  backdropIntensity: 0.3,
  backdropSaturation: 1.4,
  outputSwitch: true,
};

const percent = (value: unknown, min: number, max: number, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) / 100 : fallback;

export function readMediaSettings(values: SettingsValues): MediaSettings {
  const raw = values[SECTION] ?? {};
  const d = DEFAULT_MEDIA_SETTINGS;
  const style = BAR_STYLES.find((s) => s === raw.barStyle);
  return {
    barStyle: style ?? d.barStyle,
    backdrop: typeof raw.backdrop === "boolean" ? raw.backdrop : d.backdrop,
    backdropIntensity: percent(raw.backdropIntensity, 5, 70, d.backdropIntensity),
    backdropSaturation: percent(raw.backdropSaturation, 50, 220, d.backdropSaturation),
    outputSwitch: typeof raw.outputSwitch === "boolean" ? raw.outputSwitch : d.outputSwitch,
  };
}

/** The cover behind the open island, or null when it is off or nothing plays. */
export function coverBackdrop(settings: MediaSettings, hasMedia: boolean): CoverBackdrop | null {
  if (!settings.backdrop || !hasMedia) return null;
  return { opacity: settings.backdropIntensity, saturation: settings.backdropSaturation };
}

/** Controller: the player settings, kept in sync with the settings window. */
export function useMediaSettings(): MediaSettings {
  const values = useSettingsValues();
  return useMemo(() => readMediaSettings(values), [values]);
}
