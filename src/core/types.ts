/** Mirrors `core::geometry::Rect` (logical px, relative to the window). */
export interface IslandRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Mirrors `core::config::AppConfig`. */
export interface AppConfig {
  monitorIndex: number;
  topOffset: number;
  hideOnFullscreen: boolean;
  modules: Record<string, boolean>;
  moduleSettings: Record<string, unknown>;
  /** Validated by `shell/appearance.ts`. */
  appearance: unknown;
}

export type IslandMode = "compact" | "hover" | "expanded";

export type IslandEvent = "pointerEnter" | "pointerLeave" | "click" | "collapse";
