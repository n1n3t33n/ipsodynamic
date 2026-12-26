import { useEffect, useMemo, useRef, useState } from "react";
import { getAgentSessions, onAgentSessions } from "./ipc";
import { FINISHED_POPUP_MS, justFinished, rankSessions, summarize } from "./summary";
import type { AgentSession } from "./types";

/** Controller: keeps the agent sessions in sync with Rust and derives what to show. */
export function useAgentSessions() {
  const [sessions, setSessions] = useState<AgentSession[]>([]);
  const [finished, setFinished] = useState(false);
  const previous = useRef<AgentSession[]>([]);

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

  // An agent that has just finished pops out for a moment.
  useEffect(() => {
    const popped = justFinished(previous.current, sessions);
    previous.current = sessions;
    if (!popped) return;
    setFinished(true);
    const timer = window.setTimeout(() => setFinished(false), FINISHED_POPUP_MS);
    return () => window.clearTimeout(timer);
  }, [sessions]);

  const ranked = useMemo(() => rankSessions(sessions), [sessions]);
  const summary = useMemo(() => summarize(sessions), [sessions]);
  return { sessions: ranked, summary, finished };
}
