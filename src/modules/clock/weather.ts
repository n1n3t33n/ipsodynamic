import { invoke } from "@tauri-apps/api/core";

/** Mirrors `modules::weather::Sky` and `Weather`. */
export type Sky = "clear" | "partly-cloudy" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "storm";

export interface Weather {
  temperatureC: number;
  sky: Sky;
  label: string;
  city: string;
  isDay: boolean;
}

/** Same cadence as the Rust cache: asking sooner only returns the cached answer. */
export const WEATHER_REFRESH_MS = 30 * 60_000;

export function getWeather(refresh: boolean): Promise<Weather> {
  return invoke<Weather>("get_weather", { refresh });
}

/** "9°" with a real minus sign below zero. */
export function formatTemperature(celsius: number): string {
  const rounded = Math.round(celsius);
  return `${rounded < 0 ? "\u2212" : ""}${Math.abs(rounded)}°`;
}

/** Spoken and tooltip text: "9° · Nuageux · Paris". */
export function weatherText(w: Weather): string {
  return [formatTemperature(w.temperatureC), w.label, w.city].filter(Boolean).join(" · ");
}
