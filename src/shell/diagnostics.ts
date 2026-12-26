/** Figures of the diagnostics overlay (Ctrl+Shift+D on the island). */
export interface Diagnostics {
  fps: number;
  /** JS heap in use, in MB; null where the engine does not tell. */
  memoryMb: number | null;
  /** Windows display scale, e.g. 1.5 for 150 %. */
  scale: number;
  /** Round trip of one call to the Rust side, in ms; null before the first one. */
  ipcMs: number | null;
}

const BYTES_PER_MB = 1024 * 1024;
const MS_PER_S = 1000;

/** Frames counted over a span, as frames per second (rounded). */
export function framesPerSecond(frames: number, spanMs: number): number {
  return spanMs > 0 ? Math.round((frames * MS_PER_S) / spanMs) : 0;
}

/** Chromium-only `performance.memory`; absent elsewhere. */
export function heapMb(perf: unknown): number | null {
  const memory = (perf as { memory?: { usedJSHeapSize?: unknown } } | null)?.memory;
  const used = memory?.usedJSHeapSize;
  return typeof used === "number" && Number.isFinite(used) ? Math.round(used / BYTES_PER_MB) : null;
}

/** The lines the overlay shows. */
export function diagnosticLines(d: Diagnostics): string[] {
  return [
    `${d.fps} img/s`,
    d.memoryMb === null ? "mémoire : ?" : `mémoire : ${d.memoryMb} Mo`,
    `échelle : ${Math.round(d.scale * 100)} %`,
    d.ipcMs === null ? "IPC : …" : `IPC : ${d.ipcMs.toFixed(1)} ms`,
  ];
}
