import type { IslandContent } from "../../shell/contents";
import { ASSISTANTS_PRIORITY, assistantsPanelHeight } from "./assistants";
import { AssistantsPanel } from "./AssistantsViews";
import { useAssistants } from "./useAssistants";

/** The assistants' contribution: their tab, no badge. Only present while the module is on. */
export function useAssistantsContent(enabled: boolean): IslandContent | null {
  const assistants = useAssistants(enabled);
  if (!enabled || assistants.list.length === 0) return null;
  return {
    id: "assistants",
    priority: ASSISTANTS_PRIORITY,
    badge: null,
    panel: <AssistantsPanel assistants={assistants} />,
    panelHeight: assistantsPanelHeight(assistants.list.length),
    tab: "assistants",
  };
}
