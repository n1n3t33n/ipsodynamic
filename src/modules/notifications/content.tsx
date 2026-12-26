import type { IslandContent } from "../../shell/contents";
import { displayFor, HINT_PANEL_HEIGHT, listPanelHeight, NEW_PRIORITY, PANEL_PRIORITY } from "./notifications";
import { NotificationBadge, NotificationsHint, NotificationsPanel } from "./NotificationViews";
import { useNotifications } from "./useNotifications";

/** The notifications module's contribution: a short badge for a new one, and the list. */
export function useNotificationsContent(): IslandContent | null {
  const { state, fresh, now } = useNotifications();
  const display = displayFor(state);
  if (display === "none" && !fresh) return null;
  const hint = display === "hint";
  return {
    id: "notifications",
    priority: fresh ? NEW_PRIORITY : PANEL_PRIORITY,
    badge: fresh ? <NotificationBadge view={fresh} /> : null,
    panel: hint ? <NotificationsHint /> : <NotificationsPanel items={state.items} now={now} />,
    panelHeight: hint ? HINT_PANEL_HEIGHT : listPanelHeight(state.items),
    tab: "notifications",
    pill: "notifications",
  };
}
