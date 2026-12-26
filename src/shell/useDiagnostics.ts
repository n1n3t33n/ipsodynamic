import { useEffect, useState } from "react";
import { getConfig } from "../core/ipc";
import { framesPerSecond, heapMb, type Diagnostics } from "./diagnostics";

const SAMPLE_MS = 1000;

/** Ctrl+Shift+D toggles the overlay; while it shows, frames, memory and IPC are sampled each second. */
export function useDiagnostics(): Diagnostics | null {
  const [open, setOpen] = useState(false);
  const [figures, setFigures] = useState<Diagnostics | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === "d") setOpen((o) => !o);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    let frames = 0;
    let frame = requestAnimationFrame(function count() {
      frames += 1;
      frame = requestAnimationFrame(count);
    });
    let since = performance.now();
    let ipcMs: number | null = null;
    const timer = window.setInterval(() => {
      const now = performance.now();
      getConfig()
        .then(() => (ipcMs = performance.now() - now))
        .catch((e) => console.error("[diagnostics] IPC probe failed", e));
      setFigures({ fps: framesPerSecond(frames, now - since), memoryMb: heapMb(performance), scale: window.devicePixelRatio, ipcMs });
      frames = 0;
      since = now;
    }, SAMPLE_MS);
    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(timer);
      setFigures(null);
    };
  }, [open]);

  return open ? figures : null;
}
