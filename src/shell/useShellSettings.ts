import { useEffect, useMemo } from "react";
import { useReducedMotion } from "motion/react";
import { applyTheme, effectiveMotion, readShellSettings, themeAttributes, type MotionLevel, type ShellSettings } from "./shellSettings";
import { useSettingsValues } from "./useSettings";

/** Controller: the island's settings, applied to <html> for theme.css. */
export function useShellSettings(): { settings: ShellSettings; motion: MotionLevel } {
  const values = useSettingsValues();
  const settings = useMemo(() => readShellSettings(values), [values]);
  const systemReduced = useReducedMotion() ?? false;
  const motion = effectiveMotion(settings.motion.level, systemReduced);

  useEffect(() => {
    applyTheme(document.documentElement, themeAttributes(settings.appearance, motion));
  }, [settings.appearance, motion]);

  return { settings, motion };
}
