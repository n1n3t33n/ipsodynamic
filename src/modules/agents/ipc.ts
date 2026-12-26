/** Bridge to the Rust agents module. */
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { AgentSession } from "./types";

const SESSIONS_EVENT = "agents:sessions";

export function getAgentSessions(): Promise<AgentSession[]> {
  return invoke<AgentSession[]>("get_agent_sessions");
}

/** A fake session that finishes at once, to preview the pop-out; it goes away by itself. */
export function sendAgentTestNotice(): Promise<void> {
  return invoke("agents_test_notice");
}

export function onAgentSessions(handler: (sessions: AgentSession[]) => void): Promise<UnlistenFn> {
  return listen<AgentSession[]>(SESSIONS_EVENT, (event) => handler(event.payload));
}
