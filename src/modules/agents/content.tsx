import type { IslandContent } from "../../shell/contents";
import { AgentsBadge, AgentsPanel, agentsPanelHeight } from "./AgentsViews";
import { readShellSettings } from "../../shell/shellSettings";
import { useSettingsValues } from "../../shell/useSettings";
import { agentsPriority, FINISHED_PRIORITY } from "./summary";
import { useAgentSessions } from "./useAgentSessions";

/** The agents module's contribution to the island, or null without sessions. */
export function useAgentsContent(): IslandContent | null {
  const { sessions, summary, finished } = useAgentSessions();
  const { behavior } = readShellSettings(useSettingsValues());
  if (!summary) return null;
  const popOut = finished && behavior.agentPopup && !behavior.doNotDisturb;
  return {
    id: "agents",
    priority: popOut ? FINISHED_PRIORITY : agentsPriority(summary),
    badge: <AgentsBadge summary={summary} />,
    panel: <AgentsPanel sessions={sessions} />,
    panelHeight: agentsPanelHeight(sessions.length),
    tab: "agents",
    pill: "agents",
  };
}
