/** Colour helpers for the artwork accent. Pure: they work on raw RGBA bytes. */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

const BUCKET_BITS = 4; // 16 levels per channel
const MIN_ALPHA = 128;
/** Near-grey pixels say little about a cover's colour; they count for less. */
const GREY_WEIGHT = 0.15;

/**
 * Most represented vivid colour of an image: pixels are grouped into coarse buckets,
 * weighted by saturation, and the heaviest bucket's average is returned. Null if transparent.
 */
export function dominantColor(pixels: ArrayLike<number>): Rgb | null {
  const buckets = new Map<number, { weight: number; r: number; g: number; b: number }>();
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const [r, g, b, a] = [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]];
    if (a < MIN_ALPHA) continue;
    const spread = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
    const weight = spread < 0.12 ? GREY_WEIGHT : spread;
    const shift = 8 - BUCKET_BITS;
    const key = ((r >> shift) << (2 * BUCKET_BITS)) | ((g >> shift) << BUCKET_BITS) | (b >> shift);
    const bucket = buckets.get(key) ?? { weight: 0, r: 0, g: 0, b: 0 };
    buckets.set(key, { weight: bucket.weight + weight, r: bucket.r + r * weight, g: bucket.g + g * weight, b: bucket.b + b * weight });
  }
  let best: { weight: number; r: number; g: number; b: number } | null = null;
  for (const bucket of buckets.values()) if (!best || bucket.weight > best.weight) best = bucket;
  if (!best || best.weight === 0) return null;
  return { r: Math.round(best.r / best.weight), g: Math.round(best.g / best.weight), b: Math.round(best.b / best.weight) };
}

const MIN_LIGHTNESS = 0.55;
const MAX_LIGHTNESS = 0.78;

/** Brings a colour into a lightness range that reads on a dark island, keeping its hue. */
export function readableAccent({ r, g, b }: Rgb): string {
  const [h, s, l] = toHsl(r / 255, g / 255, b / 255);
  const lightness = Math.min(MAX_LIGHTNESS, Math.max(MIN_LIGHTNESS, l));
  const saturation = Math.max(s, 0.35);
  return `hsl(${Math.round(h)} ${Math.round(saturation * 100)}% ${Math.round(lightness * 100)}%)`;
}

function toHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
