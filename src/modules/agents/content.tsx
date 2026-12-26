import type { IslandContent } from "../../shell/contents";
import { AgentsBadge, AgentsPanel, agentsPanelHeight } from "./AgentsViews";
import { agentsPriority } from "./summary";
import { useAgentSessions } from "./useAgentSessions";

/** The agents module's contribution to the island, or null without sessions. */
export function useAgentsContent(): IslandContent | null {
  const { sessions, summary } = useAgentSessions();
  if (!summary) return null;
  return {
    id: "agents",
    priority: agentsPriority(summary),
    badge: <AgentsBadge summary={summary} />,
    panel: <AgentsPanel sessions={sessions} />,
    panelHeight: agentsPanelHeight(sessions.length),
    tab: "agents",
    pill: "agents",
  };
}
