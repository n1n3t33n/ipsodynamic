import type { IslandEvent, IslandMode } from "./types";

/** Delay before an open island closes once the pointer has left it. */
export const COLLAPSE_DELAY_MS = 1500;

/**
 * Island state machine.
 * compact —hover→ hover —click→ expanded —click→ hover; expanded closes after the
 * pointer has been away for COLLAPSE_DELAY_MS ("collapse").
 */
export function nextMode(mode: IslandMode, event: IslandEvent): IslandMode {
  switch (mode) {
    case "compact":
      if (event === "pointerEnter") return "hover";
      if (event === "click") return "expanded";
      return mode;
    case "hover":
      if (event === "pointerLeave") return "compact";
      if (event === "click") return "expanded";
      return mode;
    case "expanded":
      if (event === "click") return "hover";
      if (event === "collapse") return "compact";
      return mode;
  }
}

/** True when leaving the island should start the collapse timer. */
export function needsCollapseTimer(mode: IslandMode, pointerInside: boolean): boolean {
  return mode === "expanded" && !pointerInside;
}
