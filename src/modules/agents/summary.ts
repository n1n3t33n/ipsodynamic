import type { AgentSession, AgentStatus, AgentsSummary } from "./types";

/** Higher = more urgent. A session waiting for the user always wins. */
const PRIORITY: Record<AgentStatus, number> = { waiting: 3, working: 2, done: 1, idle: 0 };

export function statusLabel(session: AgentSession): string {
  switch (session.status) {
    case "waiting":
      return session.tool ? `Attend ton accord (${session.tool})` : "Attend ta réponse";
    case "working":
      return session.tool ? `${session.tool}…` : "Réfléchit…";
    case "done":
      return "Terminé";
    case "idle":
      return "Prêt";
  }
}

/** Most urgent first, then most recent. Returns a new array. */
export function rankSessions(sessions: readonly AgentSession[]): AgentSession[] {
  return [...sessions].sort(
    (a, b) => PRIORITY[b.status] - PRIORITY[a.status] || b.updatedMs - a.updatedMs,
  );
}

export function summarize(sessions: readonly AgentSession[]): AgentsSummary | null {
  const [top] = rankSessions(sessions);
  if (!top) return null;
  return { tone: top.status, headline: `${top.project} · ${statusLabel(top)}`, count: sessions.length };
}

/** Island priority: a session waiting for you outranks music; a finished one does not. */
const ISLAND_PRIORITY: Record<AgentStatus, number> = { waiting: 100, working: 60, done: 30, idle: 10 };

export function agentsPriority(summary: AgentsSummary): number {
  return ISLAND_PRIORITY[summary.tone];
}

/** For a few seconds after an agent finishes, the closed island shows it like a waiting one. */
export const FINISHED_POPUP_MS = 6000;
export const FINISHED_PRIORITY = ISLAND_PRIORITY.waiting;

/** Whether a session has just turned "done" (one that was already done, or new, does not count). */
export function justFinished(previous: readonly AgentSession[], next: readonly AgentSession[]): boolean {
  const before = new Map(previous.map((s) => [s.id, s.status]));
  return next.some((s) => s.status === "done" && before.has(s.id) && before.get(s.id) !== "done");
}
