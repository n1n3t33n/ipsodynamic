import { useEffect, useRef, useState } from "react";
import { readResult, RENDER_TIMEOUT_MS, workerSource, type WidgetResult, type WidgetSnapshot } from "./sandbox";

const MS_PER_S = 1000;

/** Controller: runs the widget's code in a Web Worker every `interval` seconds with the latest
 *  snapshot. A render that hangs is stopped and the worker rebuilt at the next tick. */
export function useWidget(code: string, interval: number, enabled: boolean, snapshot: WidgetSnapshot): WidgetResult | null {
  const [result, setResult] = useState<WidgetResult | null>(null);
  const latest = useRef(snapshot);

  useEffect(() => {
    latest.current = snapshot;
  }, [snapshot]);

  useEffect(() => {
    if (!enabled || !code.trim()) {
      setResult(null);
      return;
    }
    let worker: Worker | null = null;
    let deadline = 0;

    const start = () => {
      const url = URL.createObjectURL(new Blob([workerSource(code)], { type: "text/javascript" }));
      try {
        const next = new Worker(url);
        next.onmessage = (event: MessageEvent<unknown>) => {
          window.clearTimeout(deadline);
          setResult(readResult(event.data));
        };
        next.onerror = (event: ErrorEvent) => {
          event.preventDefault();
          window.clearTimeout(deadline);
          setResult({ ok: false, error: event.message || "erreur dans le code" });
        };
        return next;
      } finally {
        URL.revokeObjectURL(url);
      }
    };

    const tick = () => {
      try {
        worker ??= start();
      } catch (error) {
        setResult({ ok: false, error: `impossible de lancer le code (${String(error)})` });
        return;
      }
      const running = worker;
      deadline = window.setTimeout(() => {
        running.terminate();
        if (worker === running) worker = null;
        setResult({ ok: false, error: "le code a pris plus d'une seconde, il a été arrêté" });
      }, RENDER_TIMEOUT_MS);
      running.postMessage(latest.current);
    };

    tick();
    const timer = window.setInterval(tick, interval * MS_PER_S);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(deadline);
      worker?.terminate();
    };
  }, [code, interval, enabled]);

  return result;
}
