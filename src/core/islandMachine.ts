import type { IslandEvent, IslandMode } from "./types";

/**
 * Island state machine.
 * compact —hover→ hover —click→ expanded —click→ hover; expanded closes after the
 * pointer has been away for the chosen delay ("collapse"). With `openOnHover`, hovering the
 * pill opens it directly.
 */
export function nextMode(mode: IslandMode, event: IslandEvent, openOnHover = false): IslandMode {
  switch (mode) {
    case "compact":
      if (event === "pointerEnter") return openOnHover ? "expanded" : "hover";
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
