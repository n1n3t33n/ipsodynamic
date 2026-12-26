import { useCallback, useEffect, useState } from "react";
import { controlSystem, getAudioApps, getSystemState, onOsd, onPeak, onSystemState, watchSystem } from "./ipc";
import type { SystemView } from "./layout";
import { EMPTY_STATE, OSD_VISIBLE_MS } from "./status";
import type { AppAudio, Osd, SystemAction, SystemState } from "./types";

/** The mixer list refreshes this often while it is shown. */
const MIXER_REFRESH_MS = 1500;

function release(unlisten: Promise<() => void>) {
  unlisten.then((stop) => stop()).catch((e) => console.error("[system] unlisten failed", e));
}

export interface SystemController {
  state: SystemState;
  osd: Osd | null;
  view: SystemView;
  setView: (view: SystemView) => void;
  /** Last mixer list (kept while the mixer is hidden, so the island opens at its size). */
  apps: AppAudio[];
  refreshApps: () => void;
  control: (action: SystemAction) => void;
}

/** Controller: mirrors the system state, shows the OSD for a moment, sends actions. */
export function useSystem(): SystemController {
  const [state, setState] = useState<SystemState>(EMPTY_STATE);
  const [osd, setOsd] = useState<Osd | null>(null);
  const [view, setView] = useState<SystemView>("hardware");
  const [apps, setApps] = useState<AppAudio[]>([]);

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

  const refreshApps = useCallback(() => {
    getAudioApps()
      .then(setApps)
      .catch((e) => console.error("[system] cannot read the mixer", e));
  }, []);

  const control = useCallback(
    (action: SystemAction) => {
      // The mixer shows the change at once; the next refresh confirms it.
      if (action.type === "setAppVolume") {
        setApps((list) => list.map((a) => (a.id === action.id ? { ...a, percent: action.percent, muted: false } : a)));
      } else if (action.type === "toggleAppMute") {
        setApps((list) => list.map((a) => (a.id === action.id ? { ...a, muted: !a.muted } : a)));
      }
      controlSystem(action)
        .then(() => (action.type === "toggleAppMute" ? refreshApps() : undefined))
        .catch((e) => console.error(`[system] ${action.type} failed`, e));
    },
    [refreshApps],
  );

  return { state, osd, view, setView, apps, refreshApps, control };
}

/** While mounted (the system tab is on screen), the detailed measures run in Rust. */
export function useSystemWatch(): void {
  useEffect(() => {
    watchSystem(true).catch((e) => console.error("[system] cannot start the measures", e));
    return () => {
      watchSystem(false).catch((e) => console.error("[system] cannot stop the measures", e));
    };
  }, []);
}

/** While mounted, the mixer list is refreshed. */
export function useMixerRefresh(refresh: () => void): void {
  useEffect(() => {
    refresh();
    const id = window.setInterval(refresh, MIXER_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [refresh]);
}

/** Output level 0–100 while mounted (only the meter re-renders with it). */
export function usePeak(): number {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    let live = true;
    const listener = onPeak((next) => live && setLevel(next));
    return () => {
      live = false;
      release(listener);
    };
  }, []);
  return level;
}
