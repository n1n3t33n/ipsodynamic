import { useEffect, useState } from "react";
import { fragmentSource } from "../shell/shader/shaders";
import { createRenderer } from "../shell/shader/webgl";

const CHECK_DELAY_MS = 400;

export type GlslCheck = { state: "checking" } | { state: "ok" } | { state: "error"; message: string };

/** Compiles the custom background a moment after typing stops, on a canvas kept off screen. */
export function useGlslCheck(source: string): GlslCheck {
  const [check, setCheck] = useState<GlslCheck>({ state: "checking" });
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const fragment = fragmentSource("custom", source);
      if (!fragment) return setCheck({ state: "error", message: "le code est vide" });
      const result = createRenderer(document.createElement("canvas"), fragment);
      if (!result.ok) return setCheck({ state: "error", message: result.error });
      result.renderer.dispose();
      setCheck({ state: "ok" });
    }, CHECK_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [source]);
  return check;
}
