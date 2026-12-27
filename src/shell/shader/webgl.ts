import { readableError } from "./shaders";

/** A compiled background, drawn on demand. */
export interface ShaderRenderer {
  draw: (seconds: number, accent: readonly [number, number, number]) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

export type RendererResult = { ok: true; renderer: ShaderRenderer } | { ok: false; error: string };

/** A full-screen triangle: no vertex buffer needed. */
const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | string {
  const shader = gl.createShader(type);
  if (!shader) return "impossible de créer le shader";
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  const log = gl.getShaderInfoLog(shader) ?? "erreur inconnue";
  gl.deleteShader(shader);
  return readableError(log);
}

/** Compiles a fragment shader on the canvas; the error says what is wrong, at the user's line. */
export function createRenderer(canvas: HTMLCanvasElement, fragment: string): RendererResult {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: "low-power" });
  if (!gl) return { ok: false, error: "WebGL 2 indisponible sur cet écran" };
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const frag = compile(gl, gl.FRAGMENT_SHADER, fragment);
  if (typeof vertex === "string") return { ok: false, error: vertex };
  if (typeof frag === "string") return { ok: false, error: frag };
  const program = gl.createProgram();
  if (!program) return { ok: false, error: "impossible de créer le programme" };
  gl.attachShader(program, vertex);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(frag);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const error = readableError(gl.getProgramInfoLog(program) ?? "erreur d'assemblage");
    gl.deleteProgram(program);
    return { ok: false, error };
  }
  const time = gl.getUniformLocation(program, "u_time");
  const resolution = gl.getUniformLocation(program, "u_resolution");
  const accentLocation = gl.getUniformLocation(program, "u_accent");
  return {
    ok: true,
    renderer: {
      draw(seconds, accent) {
        gl.useProgram(program);
        gl.uniform1f(time, seconds);
        gl.uniform2f(resolution, canvas.width, canvas.height);
        gl.uniform3f(accentLocation, accent[0], accent[1], accent[2]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      resize(width, height) {
        canvas.width = Math.max(1, Math.round(width));
        canvas.height = Math.max(1, Math.round(height));
        gl.viewport(0, 0, canvas.width, canvas.height);
      },
      dispose() {
        gl.deleteProgram(program);
      },
    },
  };
}

/** Any CSS colour (including color-mix) as 0-1 RGB, through a 1×1 canvas. */
export function cssColorToRgb(color: string): [number, number, number] | null {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (!ctx || !color) return null;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}
