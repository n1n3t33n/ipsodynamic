/** Pure wording of the system measures (French number formats). */
import type { Battery, Network, Stats, Wifi } from "./types";
import type { RateUnit } from "./settings";

const STEP = 1000;
const BYTE_UNITS = ["o/s", "Ko/s", "Mo/s", "Go/s"] as const;
const BIT_UNITS = ["b/s", "kb/s", "Mb/s", "Gb/s"] as const;
const MB_PER_GB = 1024;

const number = (value: number, digits: number) =>
  value.toLocaleString("fr-FR", { maximumFractionDigits: digits, minimumFractionDigits: 0 });

/** "11,6 Ko/s", "1,2 Mo/s", "96 Mb/s": one decimal below 10, none above. */
export function formatRate(bytesPerSec: number, unit: RateUnit): string {
  const units = unit === "bits" ? BIT_UNITS : BYTE_UNITS;
  let value = Math.max(0, unit === "bits" ? bytesPerSec * 8 : bytesPerSec);
  let index = 0;
  while (value >= STEP && index < units.length - 1) {
    value /= STEP;
    index += 1;
  }
  return `${number(value, value < 10 && index > 0 ? 1 : 0)} ${units[index]}`;
}

export const memoryGb = (mb: number): string => number(mb / MB_PER_GB, 1);

export function memoryRatio(stats: Stats): number {
  return stats.memoryTotalMb > 0 ? Math.min(1, stats.memoryUsedMb / stats.memoryTotalMb) : 0;
}

/** Name of the connection: the Wi-Fi network when Windows tells it, else its kind. */
export function networkName(network: Network | null, wifi: Wifi | null): string {
  if (network?.kind === "ethernet") return "Ethernet";
  if (network?.kind === "offline") return "Hors ligne";
  if (wifi) return wifi.ssid ?? "Wi-Fi";
  return network ? "Wi-Fi" : "Réseau";
}

export function batteryTitle(battery: Battery): string {
  return battery.charging ? "En charge" : battery.plugged ? "Branchée" : "Batterie";
}

export function batteryDetail(battery: Battery): string | null {
  return battery.health === null ? null : `Santé ${battery.health} %`;
}

/** Percent label of a slider ("Muet" while muted). */
export function percentText(percent: number, muted = false): string {
  return muted ? "Muet" : `${Math.round(percent)} %`;
}

const HEADPHONE_WORDS = ["casque", "headphone", "headset", "écouteur", "earbud", "airpods", "buds"];

/** Which glyph an output gets, from its name (Windows gives no reliable form factor here). */
export function outputIcon(name: string): "headphones" | "speaker" {
  const lower = name.toLowerCase();
  return HEADPHONE_WORDS.some((word) => lower.includes(word)) ? "headphones" : "speaker";
}

/** The output after the default one, in Windows' order (wraps around); null below two. */
export function nextOutput<T extends { default: boolean }>(outputs: readonly T[]): T | null {
  if (outputs.length < 2) return null;
  const index = outputs.findIndex((o) => o.default);
  return outputs[(index + 1) % outputs.length] ?? null;
}
