/** Mirrors `modules::agents::sessions::AgentSession`. */
export type AgentStatus = "idle" | "working" | "waiting" | "done";

export interface AgentSession {
  id: string;
  source: string;
  project: string;
  status: AgentStatus;
  tool: string | null;
  updatedMs: number;
}

export interface AgentsSummary {
  /** Status that deserves attention first. */
  tone: AgentStatus;
  /** Short text for the compact island, e.g. "my-app · Bash". */
  headline: string;
  count: number;
}
