import { useEffect, useState } from "react";
import { getSettings, onSettingsChange } from "../core/settings/ipc";
import type { SettingsValues } from "../core/settings/types";

/** Controller: the effective settings, kept in sync with every change saved in Rust. */
export function useSettingsValues(): SettingsValues {
  const [values, setValues] = useState<SettingsValues>({});
  useEffect(() => {
    let live = true;
    const unlisten = onSettingsChange((next) => live && setValues(next));
    getSettings()
      .then((initial) => live && setValues(initial))
      .catch((e) => console.error("[settings] cannot load", e));
    return () => {
      live = false;
      unlisten.then((stop) => stop()).catch((e) => console.error("[settings] unlisten failed", e));
    };
  }, []);
  return values;
}
