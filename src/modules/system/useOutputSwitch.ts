import { useCallback, useEffect, useState } from "react";
import { nextOutput } from "./format";
import { controlSystem, getAudioOutputs } from "./ipc";
import type { OutputDevice } from "./types";

/** The list is read again this often while the switch is shown (a headset plugged in). */
const OUTPUT_REFRESH_MS = 3000;

export interface OutputSwitch {
  current: OutputDevice | null;
  /** The output a click moves to; null with fewer than two outputs. */
  next: OutputDevice | null;
  switchNext: () => void;
}

/** Controller for other modules (the player): one click moves to the next audio output. */
export function useOutputSwitch(): OutputSwitch {
  const [outputs, setOutputs] = useState<OutputDevice[]>([]);

  const refresh = useCallback(() => {
    getAudioOutputs()
      .then(setOutputs)
      .catch((e) => console.error("[media] cannot list the audio outputs", e));
  }, []);

  useEffect(() => {
    refresh();
    const id = window.setInterval(refresh, OUTPUT_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [refresh]);

  const next = nextOutput(outputs);
  const switchNext = useCallback(() => {
    if (!next) return;
    setOutputs((list) => list.map((o) => ({ ...o, default: o.id === next.id })));
    controlSystem({ type: "setOutput", id: next.id })
      .catch((e) => console.error("[media] cannot switch the audio output", e))
      .finally(refresh);
  }, [next, refresh]);

  return { current: outputs.find((o) => o.default) ?? null, next, switchNext };
}
