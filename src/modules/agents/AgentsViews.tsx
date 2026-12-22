import { statusLabel } from "./summary";
import type { AgentSession, AgentsSummary } from "./types";
import "./agents.css";

const MAX_ROWS = 3;

/** Compact line: status dot + most urgent session. */
export function AgentsBadge({ summary }: { summary: AgentsSummary }) {
  return (
    <span className="agents-badge">
      <span className={`agents-dot agents-dot--${summary.tone}`} />
      <span className="agents-badge__text">{summary.headline}</span>
      {summary.count > 1 && <span className="agents-badge__count">+{summary.count - 1}</span>}
    </span>
  );
}

/** Expanded panel: one row per session, most urgent first. */
export function AgentsPanel({ sessions }: { sessions: AgentSession[] }) {
  return (
    <ul className="agents-list">
      {sessions.slice(0, MAX_ROWS).map((s) => (
        <li key={s.id} className="agents-row">
          <span className={`agents-dot agents-dot--${s.status}`} />
          <span className="agents-row__project">{s.project}</span>
          <span className="agents-row__status">{statusLabel(s)}</span>
        </li>
      ))}
    </ul>
  );
}
