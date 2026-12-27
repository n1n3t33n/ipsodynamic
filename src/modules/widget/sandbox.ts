/** Scriptable widget: the user's JavaScript runs in a Web Worker built here. It only receives
 *  a snapshot of what the island already shows and returns a short text. It gets no DOM, no
 *  island commands (the Tauri bridge lives in the page, not the worker), and the network
 *  functions are removed before its code runs (the page's CSP blocks other sites anyway). */

/** What the widget's `render(data)` receives, refreshed at each tick. */
export interface WidgetSnapshot {
  /** "14:05". */
  time: string;
  /** "2026-12-27". */
  date: string;
  hour: number;
  minute: number;
  /** 0 = Sunday. */
  weekday: number;
  music: boolean;
  timer: boolean;
  alert: boolean;
  battery: { percent: number; charging: boolean } | null;
}

/** Longest text shown; longer results are cut. */
export const MAX_RESULT_CHARS = 80;
/** A render that takes longer is stopped and the worker restarted. */
export const RENDER_TIMEOUT_MS = 1000;

/** Default code of the settings: a starting point to change. */
export const WIDGET_EXAMPLE = `// render(data) renvoie le texte à afficher (80 caractères au plus).
// data : time, date, hour, minute, weekday, music, timer, alert, battery { percent, charging }
function render(data) {
  const left = 18 - data.hour;
  if (left > 0) return \`Encore \${left} h avant 18 h\`;
  return data.music ? "Bonne écoute" : "Bonne soirée";
}`;

/** Network and code-loading globals removed from the worker, on itself and its prototypes. */
const BLOCKED = ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts", "indexedDB", "caches", "BroadcastChannel", "Worker", "SharedWorker", "WebTransport"];

/** The worker's code: the lock-down, the user's code in its own function scope, then the loop. */
export function workerSource(userCode: string): string {
  return `"use strict";
(() => {
  const blocked = ${JSON.stringify(BLOCKED)};
  for (let target = self; target; target = Object.getPrototypeOf(target)) {
    for (const name of blocked) {
      try { if (Object.prototype.hasOwnProperty.call(target, name)) delete target[name]; } catch {}
      try { if (Object.prototype.hasOwnProperty.call(target, name)) Object.defineProperty(target, name, { value: undefined }); } catch {}
    }
  }
})();
const __render = (() => {
${userCode}
;return typeof render === "function" ? render : null;
})();
self.onmessage = (event) => {
  try {
    if (!__render) throw new Error("définissez une fonction render(data)");
    const value = __render(Object.freeze(event.data));
    self.postMessage({ ok: true, text: String(value ?? "") });
  } catch (error) {
    self.postMessage({ ok: false, text: String(error && error.message ? error.message : error) });
  }
};`;
}

export type WidgetResult = { ok: true; text: string } | { ok: false; error: string };

/** Checks what the worker sent back (never trusted): a short single-line text or an error. */
export function readResult(message: unknown): WidgetResult {
  if (typeof message !== "object" || message === null) return { ok: false, error: "réponse illisible" };
  const { ok, text } = message as { ok?: unknown; text?: unknown };
  if (typeof text !== "string") return { ok: false, error: "réponse illisible" };
  const line = text.replace(/\s+/g, " ").trim().slice(0, MAX_RESULT_CHARS);
  return ok === true ? { ok: true, text: line } : { ok: false, error: line || "erreur inconnue" };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** The snapshot for a moment and what the island shows. */
export function snapshotAt(now: Date, signals: { music: boolean; timer: boolean; alert: boolean }, battery: WidgetSnapshot["battery"]): WidgetSnapshot {
  return {
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    hour: now.getHours(),
    minute: now.getMinutes(),
    weekday: now.getDay(),
    ...signals,
    battery,
  };
}
