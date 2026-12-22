import { AgentsBadge, AgentsPanel } from "./modules/agents/AgentsViews";
import { useAgentSessions } from "./modules/agents/useAgentSessions";
import { Island } from "./shell/Island";
import { useIsland } from "./shell/useIsland";

export default function App() {
  const { ref, mode, onClick } = useIsland();
  const agents = useAgentSessions();
  return (
    <Island
      islandRef={ref}
      mode={mode}
      onClick={onClick}
      badge={agents.summary && <AgentsBadge summary={agents.summary} />}
      panel={agents.sessions.length > 0 ? <AgentsPanel sessions={agents.sessions} /> : undefined}
    />
  );
}
