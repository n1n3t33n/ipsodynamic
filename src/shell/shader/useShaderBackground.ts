import { useEffect, useRef, useState, type RefObject } from "react";
import { fragmentSource, type BackgroundId } from "./shaders";
import { createRenderer, cssColorToRgb } from "./webgl";

export interface ShaderOptions {
  background: BackgroundId;
  custom: string;
  /** False: nothing is drawn (closed island with the GPU saver on, hidden window). */
  running: boolean;
  /** False: one still frame, no animation (motion off). */
  animate: boolean;
}

/** 30 images/s and half the pixels: a soft background does not need more. */
const FRAME_MS = 1000 / 30;
const RESOLUTION_SCALE = 0.5;
const FALLBACK_ACCENT: [number, number, number] = [0.29, 0.64, 1];
const MS_PER_S = 1000;

/** The theme accent, resolved by the browser (it may be a color-mix of the artwork colour). */
function readAccent(probe: HTMLElement): [number, number, number] {
  return cssColorToRgb(getComputedStyle(probe).color) ?? FALLBACK_ACCENT;
}

/** Controller: compiles the chosen background and draws it while it may run.
 *  Returns the compile error of a custom background, if any. */
export function useShaderBackground(canvas: RefObject<HTMLCanvasElement | null>, options: ShaderOptions): string | null {
  const { background, custom, running, animate } = options;
  const [error, setError] = useState<string | null>(null);
  const accent = useRef<[number, number, number]>(FALLBACK_ACCENT);

  useEffect(() => {
    const element = canvas.current;
    const fragment = fragmentSource(background, custom);
    if (!element || !fragment || !running) return;
    const result = createRenderer(element, fragment);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    const { renderer } = result;

    const probe = document.createElement("span");
    probe.style.cssText = "position:absolute;width:0;height:0;color:var(--accent)";
    element.after(probe);
    accent.current = readAccent(probe);
    const themeWatch = new MutationObserver(() => (accent.current = readAccent(probe)));
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "data-accent", "data-theme"] });

    const fit = () => renderer.resize(element.clientWidth * RESOLUTION_SCALE, element.clientHeight * RESOLUTION_SCALE);
    const sizeWatch = new ResizeObserver(fit);
    sizeWatch.observe(element);
    fit();

    const start = performance.now();
    let last = 0;
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < FRAME_MS) return;
      last = now;
      renderer.draw((now - start) / MS_PER_S, accent.current);
    };
    if (animate) frame = requestAnimationFrame(tick);
    else renderer.draw(0, accent.current);

    return () => {
      cancelAnimationFrame(frame);
      sizeWatch.disconnect();
      themeWatch.disconnect();
      probe.remove();
      renderer.dispose();
    };
  }, [canvas, background, custom, running, animate]);

  return background === "none" ? null : error;
}
