import { useRef, type CSSProperties } from "react";
import type { ShellSettings } from "../shellSettings";
import { useShaderBackground } from "./useShaderBackground";
import "./shader.css";

interface Props {
  settings: Pick<ShellSettings["appearance"], "background" | "backgroundIntensity" | "customShader">;
  running: boolean;
  animate: boolean;
}

const PERCENT = 100;

/** The island's animated background: a canvas behind the content, faded by the intensity. */
export function ShaderBackground({ settings, running, animate }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const error = useShaderBackground(canvas, { background: settings.background, custom: settings.customShader, running, animate });
  if (settings.background === "none") return null;
  // On a compile error the canvas stays (hidden) so the next edit can compile again.
  const opacity = error ? 0 : settings.backgroundIntensity / PERCENT;
  const style = { "--shader-opacity": opacity } as CSSProperties;
  return <canvas ref={canvas} className="island__shader" style={style} aria-hidden />;
}
