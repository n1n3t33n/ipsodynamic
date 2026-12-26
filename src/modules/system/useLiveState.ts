import { useEffect, useState } from "react";
import { getSystemState, onSystemState } from "./ipc";
import { EMPTY_STATE } from "./status";
import type { SystemState } from "./types";

/** Controller for other modules (the overview): the system state, read-only, while `active`.
 *  Off (system module stopped), nothing is asked of the backend. */
export function useLiveSystemState(active: boolean): SystemState {
  const [state, setState] = useState<SystemState>(EMPTY_STATE);
  useEffect(() => {
    if (!active) {
      setState(EMPTY_STATE);
      return;
    }
    let live = true;
    const listener = onSystemState((next) => live && setState(next));
    getSystemState()
      .then((initial) => live && setState(initial))
      .catch((e) => console.error("[overview] cannot load the system state", e));
    return () => {
      live = false;
      listener.then((stop) => stop()).catch((e) => console.error("[overview] unlisten failed", e));
    };
  }, [active]);
  return state;
}
