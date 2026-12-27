import { useCallback, useEffect, useState } from "react";
import { useSettingsValues } from "../../shell/useSettings";
import type { Assistant } from "./assistants";
import { getAssistants, toggleAssistant } from "./ipc";

export interface AssistantsController {
  list: Assistant[];
  /** Why the last drawer could not open, if it failed. */
  error: string | null;
  toggle: (label: string) => void;
}

/** Controller: the list (read again whenever the settings change) and the drawer toggle. */
export function useAssistants(enabled: boolean): AssistantsController {
  const values = useSettingsValues();
  const [list, setList] = useState<Assistant[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    getAssistants()
      .then((next) => alive && setList(next))
      .catch((e) => console.error("[assistants] cannot read the list", e));
    return () => {
      alive = false;
    };
  }, [enabled, values]);

  const toggle = useCallback((label: string) => {
    setError(null);
    toggleAssistant(label).catch((e) => setError(String(e)));
  }, []);

  return { list: enabled ? list : [], error, toggle };
}
