import { statusLabel } from "./summary";
import type { AgentSession, AgentsSummary } from "./types";
import "./agents.css";

export const MAX_ROWS = 3;
const ROW_HEIGHT_PX = 16;
const ROW_GAP_PX = 10;

/** Height of the panel for `count` sessions (rows are capped). */
export function agentsPanelHeight(count: number): number {
  const rows = Math.min(Math.max(count, 1), MAX_ROWS);
  return rows * ROW_HEIGHT_PX + (rows - 1) * ROW_GAP_PX;
}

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
