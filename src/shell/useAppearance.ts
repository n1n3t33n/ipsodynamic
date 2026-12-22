import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import { getConfig, onAppearanceChange } from "../core/ipc";
import { applyAppearance, DEFAULT_APPEARANCE, parseAppearance, type Appearance } from "./appearance";

/** Controller: loads the saved appearance, follows tray changes, applies it to <html>. */
export function useAppearance(): { appearance: Appearance; reducedMotion: boolean } {
  const [appearance, setAppearance] = useState<Appearance>(DEFAULT_APPEARANCE);
  const systemReduced = useReducedMotion() ?? false;

  useEffect(() => {
    let live = true;
    const unlisten = onAppearanceChange((next) => live && setAppearance(parseAppearance(next)));
    getConfig()
      .then((config) => live && setAppearance(parseAppearance(config.appearance)))
      .catch((e) => console.error("[appearance] cannot load config", e));
    return () => {
      live = false;
      unlisten.then((stop) => stop()).catch((e) => console.error("[appearance] unlisten failed", e));
    };
  }, []);

  useEffect(() => applyAppearance(document.documentElement, appearance), [appearance]);

  return { appearance, reducedMotion: systemReduced || appearance.motion === "reduced" };
}
