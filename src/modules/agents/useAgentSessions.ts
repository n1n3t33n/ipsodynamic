import { useEffect, useMemo, useState } from "react";
import { getAgentSessions, onAgentSessions } from "./ipc";
import { rankSessions, summarize } from "./summary";
import type { AgentSession } from "./types";

/** Controller: keeps the agent sessions in sync with Rust and derives what to show. */
export function useAgentSessions() {
  const [sessions, setSessions] = useState<AgentSession[]>([]);

  useEffect(() => {
    let live = true;
    const unlisten = onAgentSessions((next) => live && setSessions(next));
    getAgentSessions()
      .then((initial) => live && setSessions(initial))
      .catch((e) => console.error("[agents] cannot load sessions", e));
    return () => {
      live = false;
      unlisten.then((stop) => stop()).catch((e) => console.error("[agents] unlisten failed", e));
    };
  }, []);

  const ranked = useMemo(() => rankSessions(sessions), [sessions]);
  const summary = useMemo(() => summarize(sessions), [sessions]);
  return { sessions: ranked, summary };
}
