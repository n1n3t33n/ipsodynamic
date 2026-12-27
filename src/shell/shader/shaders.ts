/** Animated backgrounds of the island (Réglages › Apparence › Fond animé). Each one is a GLSL
 *  function `vec3 shade(vec2 uv, float t)`: uv from 0 to 1, t in seconds, `u_accent` the theme
 *  accent (0-1 RGB). The custom background uses the same contract. */
export type BackgroundId = "none" | "aurora" | "plasma" | "waves" | "nebula" | "custom";

export const BACKGROUND_IDS: readonly BackgroundId[] = ["none", "aurora", "plasma", "waves", "nebula", "custom"];

const AURORA = `
vec3 shade(vec2 uv, float t) {
  float band = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float y = 0.5 + 0.18 * sin(uv.x * (2.0 + fi) + t * (0.35 + 0.1 * fi) + fi * 1.7);
    band += 0.022 / abs(uv.y - y) * (0.6 + 0.4 * sin(t * 0.5 + fi));
  }
  vec3 tint = mix(u_accent, vec3(0.35, 0.95, 0.75), 0.35 + 0.25 * sin(t * 0.2));
  return tint * clamp(band, 0.0, 1.5) * 0.55;
}`;

const PLASMA = `
vec3 shade(vec2 uv, float t) {
  vec2 p = uv * 3.0;
  float v = sin(p.x + t) + sin(p.y * 1.3 - t * 0.8) + sin((p.x + p.y) * 0.7 + t * 0.6);
  v += sin(length(p - vec2(1.5 + sin(t * 0.3), 1.5 + cos(t * 0.4))) * 2.0);
  vec3 wave = 0.5 + 0.5 * cos(vec3(0.0, 2.1, 4.2) + v);
  return mix(u_accent, wave, 0.45) * 0.6;
}`;

const WAVES = `
vec3 shade(vec2 uv, float t) {
  float lines = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float y = 0.25 + fi * 0.17 + 0.05 * sin(uv.x * 6.0 + t * (0.8 + 0.2 * fi) + fi);
    lines += smoothstep(0.012, 0.0, abs(uv.y - y));
  }
  return u_accent * (0.12 + lines * 0.7);
}`;

const NEBULA = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; }
  return v;
}
vec3 shade(vec2 uv, float t) {
  float n = fbm(uv * 3.0 + vec2(t * 0.05, -t * 0.03) + fbm(uv * 2.0 - t * 0.04));
  vec3 deep = vec3(0.05, 0.03, 0.12);
  return mix(deep, u_accent, smoothstep(0.35, 0.85, n)) * 0.8;
}`;

/** Default of the custom background's editor: a starting point to change. */
export const CUSTOM_SHADER_EXAMPLE = `// uv : position de 0 à 1 · t : secondes · u_accent : couleur d'accent
vec3 shade(vec2 uv, float t) {
  float d = length(uv - 0.5);
  float ring = 0.5 + 0.5 * sin(d * 18.0 - t * 2.0);
  return u_accent * ring * (1.0 - d);
}`;

const PRESETS: Record<Exclude<BackgroundId, "none" | "custom">, string> = { aurora: AURORA, plasma: PLASMA, waves: WAVES, nebula: NEBULA };

const HEADER = `#version 300 es
precision mediump float;
uniform float u_time;
uniform vec2 u_resolution;
uniform vec3 u_accent;
out vec4 outColor;
`;

const FOOTER = `
void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  outColor = vec4(clamp(shade(uv, u_time), 0.0, 1.0), 1.0);
}`;

/** Lines the header adds before the user's code, to report errors at the user's line numbers. */
export const HEADER_LINES = HEADER.split("\n").length - 1;

/** Full fragment shader for a background, or null for "none" (and an empty custom one). */
export function fragmentSource(id: BackgroundId, custom: string): string | null {
  if (id === "none") return null;
  const body = id === "custom" ? custom.trim() : PRESETS[id];
  return body ? HEADER + body + FOOTER : null;
}

/** Turns "ERROR: 0:12: ..." from the driver into a line of the user's code. */
export function readableError(log: string): string {
  const first = log.split("\n").find((line) => line.trim().length > 0) ?? log;
  const match = /ERROR:\s*\d+:(\d+):\s*(.*)/.exec(first);
  if (!match) return first.trim();
  const line = Number(match[1]) - HEADER_LINES;
  return line > 0 ? `ligne ${line} : ${match[2].trim()}` : match[2].trim();
}
