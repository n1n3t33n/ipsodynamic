import { useCallback, useEffect, useState } from "react";
import { getShortcuts, onShortcuts, openShortcut } from "./ipc";
import { EMPTY_STATE, ERROR_VISIBLE_MS, errorMessage, OPENED_FEEDBACK_MS, targetKey } from "./shortcuts";
import type { ShortcutsState, ShortcutTarget } from "./types";

/** New or renamed project folders show up within this delay. */
const RESCAN_MS = 60_000;

/** Controller: mirrors the project list and opens what the user clicks (by id). */
export function useShortcuts() {
  const [state, setState] = useState<ShortcutsState>(EMPTY_STATE);
  const [opened, setOpened] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const load = () =>
      getShortcuts()
        .then((next) => live && setState(next))
        .catch((e) => console.error("[shortcuts] cannot load projects", e));
    const unlisten = onShortcuts((next) => live && setState(next));
    load();
    const timer = window.setInterval(load, RESCAN_MS);
    return () => {
      live = false;
      window.clearInterval(timer);
      unlisten.then((stop) => stop()).catch((e) => console.error("[shortcuts] unlisten failed", e));
    };
  }, []);

  useEffect(() => {
    if (opened === null) return;
    const timer = window.setTimeout(() => setOpened(null), OPENED_FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [opened]);

  useEffect(() => {
    if (error === null) return;
    const timer = window.setTimeout(() => setError(null), ERROR_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [error]);

  const open = useCallback((target: ShortcutTarget) => {
    openShortcut(target)
      .then(() => {
        setError(null);
        setOpened(targetKey(target));
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  return { state, opened, error, open };
}
