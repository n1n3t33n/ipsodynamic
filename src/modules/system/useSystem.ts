import { useCallback, useEffect, useState } from "react";
import { controlSystem, getSystemState, onOsd, onSystemState } from "./ipc";
import { EMPTY_STATE, OSD_VISIBLE_MS } from "./status";
import type { Osd, SystemAction, SystemState } from "./types";

function release(unlisten: Promise<() => void>) {
  unlisten.then((stop) => stop()).catch((e) => console.error("[system] unlisten failed", e));
}

/** Controller: mirrors the system state, shows the OSD for a moment, sends volume actions. */
export function useSystem() {
  const [state, setState] = useState<SystemState>(EMPTY_STATE);
  const [osd, setOsd] = useState<Osd | null>(null);

  useEffect(() => {
    let live = true;
    const stateListener = onSystemState((next) => live && setState(next));
    const osdListener = onOsd((next) => live && setOsd(next));
    getSystemState()
      .then((initial) => live && setState(initial))
      .catch((e) => console.error("[system] cannot load state", e));
    return () => {
      live = false;
      release(stateListener);
      release(osdListener);
    };
  }, []);

  useEffect(() => {
    if (!osd) return;
    const timer = window.setTimeout(() => setOsd(null), OSD_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [osd]);

  const control = useCallback((action: SystemAction) => {
    controlSystem(action).catch((e) => console.error(`[system] ${action.type} failed`, e));
  }, []);

  return { state, osd, control };
}
