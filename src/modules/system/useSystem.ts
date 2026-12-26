import { useCallback, useEffect, useRef, useState } from "react";
import { ALERT_VISIBLE_MS, systemAlert, type SystemAlert } from "./alerts";
import { controlSystem, getAudioApps, getAudioOutputs, getSystemState, onOsd, onPeak, onSystemState, watchSystem } from "./ipc";
import type { SystemView } from "./layout";
import { EMPTY_STATE, OSD_VISIBLE_MS } from "./status";
import type { SystemSettings } from "./settings";
import type { AppAudio, Osd, OutputDevice, SystemAction, SystemState } from "./types";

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
  outputs: OutputDevice[];
  refreshOutputs: () => void;
  /** Charger, low battery or Caps Lock, shown for a moment on the closed island. */
  alert: SystemAlert | null;
  control: (action: SystemAction) => void;
}

/** Controller: mirrors the system state, shows the OSD and alerts for a moment, sends actions. */
export function useSystem(settings: SystemSettings): SystemController {
  const [state, setState] = useState<SystemState>(EMPTY_STATE);
  const [osd, setOsd] = useState<Osd | null>(null);
  const [alert, setAlert] = useState<SystemAlert | null>(null);
  const [view, setView] = useState<SystemView>("hardware");
  const [apps, setApps] = useState<AppAudio[]>([]);
  const [outputs, setOutputs] = useState<OutputDevice[]>([]);
  // Read by the event listener, which lives as long as the module.
  const previous = useRef<SystemState | null>(null);
  const alertSettings = useRef(settings);
  useEffect(() => {
    alertSettings.current = settings;
  }, [settings]);

  useEffect(() => {
    let live = true;
    const stateListener = onSystemState((next) => {
      if (!live) return;
      const before = previous.current;
      previous.current = next;
      const found = before ? systemAlert(before, next, alertSettings.current) : null;
      if (found) setAlert(found);
      setState(next);
    });
    const osdListener = onOsd((next) => live && setOsd(next));
    getSystemState()
      .then((initial) => {
        if (!live) return;
        previous.current ??= initial;
        setState(initial);
      })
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

  useEffect(() => {
    if (!alert) return;
    const timer = window.setTimeout(() => setAlert(null), ALERT_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [alert]);

  const refreshOutputs = useCallback(() => {
    getAudioOutputs()
      .then(setOutputs)
      .catch((e) => console.error("[system] cannot list the audio outputs", e));
  }, []);

  const withIcons = settings.mixerIcons;
  const refreshApps = useCallback(() => {
    getAudioApps(withIcons)
      .then(setApps)
      .catch((e) => console.error("[system] cannot read the mixer", e));
  }, [withIcons]);

  const control = useCallback(
    (action: SystemAction) => {
      // The mixer shows the change at once; the next refresh confirms it.
      if (action.type === "setAppVolume") {
        setApps((list) => list.map((a) => (a.id === action.id ? { ...a, percent: action.percent, muted: false } : a)));
      } else if (action.type === "toggleAppMute") {
        setApps((list) => list.map((a) => (a.id === action.id ? { ...a, muted: !a.muted } : a)));
      } else if (action.type === "setOutput") {
        setOutputs((list) => list.map((o) => ({ ...o, default: o.id === action.id })));
      }
      controlSystem(action)
        .then(() => {
          if (action.type === "toggleAppMute") refreshApps();
          if (action.type === "setOutput") refreshOutputs();
        })
        .catch((e) => {
          console.error(`[system] ${action.type} failed`, e);
          if (action.type === "setOutput") refreshOutputs();
        });
    },
    [refreshApps, refreshOutputs],
  );

  return { state, osd, alert, view, setView, apps, refreshApps, outputs, refreshOutputs, control };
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

/** While mounted, a list (mixer, outputs) is refreshed. */
export function useListRefresh(refresh: () => void): void {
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
