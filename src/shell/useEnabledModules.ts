import { useEffect, useState } from "react";
import { getConfig, onModulesChange } from "../core/ipc";

export type EnabledModules = Readonly<Record<string, boolean>>;

/** Controller: which modules are on, kept in sync with the tray toggles. */
export function useEnabledModules(): EnabledModules {
  const [modules, setModules] = useState<EnabledModules>({});
  useEffect(() => {
    let live = true;
    const unlisten = onModulesChange((next) => live && setModules(next));
    getConfig()
      .then((config) => live && setModules(config.modules))
      .catch((e) => console.error("[modules] cannot load", e));
    return () => {
      live = false;
      unlisten.then((stop) => stop()).catch((e) => console.error("[modules] unlisten failed", e));
    };
  }, []);
  return modules;
}
