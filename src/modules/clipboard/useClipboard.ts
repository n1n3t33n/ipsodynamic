import { useCallback, useEffect, useState } from "react";
import { COPIED_FEEDBACK_MS } from "./history";
import { clearClips, copyClip, getClipboardHistory, onClipboardHistory, removeClip } from "./ipc";
import type { ClipEntry } from "./types";

const AGE_REFRESH_MS = 30_000;

function report(action: string) {
  return (e: unknown) => console.error(`[clipboard] ${action} failed`, e);
}

/** Controller: mirrors the history, refreshes ages, sends copy/remove/clear by id. */
export function useClipboard() {
  const [entries, setEntries] = useState<ClipEntry[]>([]);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let live = true;
    const unlisten = onClipboardHistory((next) => live && setEntries(next));
    getClipboardHistory()
      .then((initial) => live && setEntries(initial))
      .catch(report("load"));
    return () => {
      live = false;
      unlisten.then((stop) => stop()).catch(report("unlisten"));
    };
  }, []);

  const hasEntries = entries.length > 0;
  useEffect(() => {
    if (!hasEntries) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), AGE_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [hasEntries, entries]);

  useEffect(() => {
    if (copiedId === null) return;
    const timer = window.setTimeout(() => setCopiedId(null), COPIED_FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [copiedId]);

  const copy = useCallback((id: number) => {
    copyClip(id)
      .then(() => setCopiedId(id))
      .catch(report("copy"));
  }, []);
  const remove = useCallback((id: number) => {
    removeClip(id).catch(report("remove"));
  }, []);
  const clear = useCallback(() => {
    clearClips().catch(report("clear"));
  }, []);

  return { entries, copiedId, now, copy, remove, clear };
}
