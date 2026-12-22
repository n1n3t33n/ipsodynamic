/** Mirrors `core::appearance::Appearance`. */
export type Material = "graphite" | "ink" | "porcelain" | "glass";
export type Accent = "azure" | "mint" | "amber" | "coral" | "lilac" | "artwork";
export type MotionLevel = "full" | "reduced";

export interface Appearance {
  material: Material;
  accent: Accent;
  motion: MotionLevel;
}

export const DEFAULT_APPEARANCE: Appearance = { material: "graphite", accent: "azure", motion: "full" };

const MATERIALS: readonly Material[] = ["graphite", "ink", "porcelain", "glass"];
const ACCENTS: readonly Accent[] = ["azure", "mint", "amber", "coral", "lilac", "artwork"];

/** Validates what Rust sent; anything unknown falls back to the default value. */
export function parseAppearance(value: unknown): Appearance {
  const raw = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  const pick = <T extends string>(list: readonly T[], v: unknown, fallback: T): T =>
    list.includes(v as T) ? (v as T) : fallback;
  return {
    material: pick(MATERIALS, raw.material, DEFAULT_APPEARANCE.material),
    accent: pick(ACCENTS, raw.accent, DEFAULT_APPEARANCE.accent),
    motion: raw.motion === "reduced" ? "reduced" : "full",
  };
}

/** Puts the appearance on the root element, where theme.css reads it. */
export function applyAppearance(root: HTMLElement, appearance: Appearance): void {
  root.dataset.theme = appearance.material;
  root.dataset.accent = appearance.accent;
  root.dataset.motion = appearance.motion;
}
