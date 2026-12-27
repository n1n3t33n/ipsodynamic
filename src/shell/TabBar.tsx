import type { MouseEvent, WheelEvent } from "react";
import {
  Bell,
  Bot,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FolderDown,
  LayoutGrid,
  Music2,
  Settings2,
  StickyNote,
  SlidersHorizontal,
  MessagesSquare,
  Timer,
  type LucideIcon,
} from "lucide-react";
import { motion, type Transition } from "motion/react";
import type { Placement, TabId } from "./contents";
import { ICON_MD, ICON_SM, ICON_STROKE } from "./icons";
import type { TabSettings } from "./tabs";
import "./tabbar.css";

export const TAB_META: Record<TabId, { label: string; icon: LucideIcon }> = {
  overview: { label: "Aperçu", icon: Clock3 },
  media: { label: "Média", icon: Music2 },
  system: { label: "Système", icon: SlidersHorizontal },
  drop: { label: "Dépôt", icon: FolderDown },
  timers: { label: "Minuteurs", icon: Timer },
  notes: { label: "Note", icon: StickyNote },
  apps: { label: "Apps", icon: LayoutGrid },
  assistants: { label: "Assistants", icon: MessagesSquare },
  agents: { label: "Agents", icon: Bot },
};

/** Badges stay short: past 9, the exact number no longer helps at a glance. */
const badgeText = (count: number) => (count > 9 ? "9+" : String(count));

export const tabPanelId = (page: Placement) => `island-tab-${page}`;

interface TabBarProps {
  tabs: readonly TabId[];
  current: Placement;
  counts: Partial<Record<TabId, number>>;
  labels: TabSettings["labels"];
  arrows: boolean;
  /** The bell is shown; `inboxAlert` adds its dot. */
  inbox: boolean;
  inboxAlert: boolean;
  onSelect: (tab: TabId) => void;
  onStep: (delta: number) => void;
  onToggleInbox: () => void;
  onWheel: (event: WheelEvent) => void;
  /** Shows the gear that opens the settings window. */
  onOpenSettings?: () => void;
  instant: boolean;
}

/** Display only: the bar of the open island — [‹] tabs [›] [bell] [gear]. */
export function TabBar(props: TabBarProps) {
  const { tabs, current, arrows, inbox, inboxAlert, onStep, onToggleInbox, onWheel, onOpenSettings } = props;
  const stop = (event: MouseEvent) => event.stopPropagation(); // a click in the bar must not close the island
  const inboxOpen = current === "notifications";
  // A single tab is no choice: the strip goes, the bell and the gear stay on the right.
  const strip = tabs.length > 1;

  return (
    <div className="tabbar" onClick={stop} onWheel={onWheel}>
      {strip && arrows && (
        <button type="button" className="tabbar__arrow" aria-label="Onglet précédent" onClick={() => onStep(-1)}>
          <ChevronLeft size={ICON_SM} strokeWidth={ICON_STROKE} aria-hidden />
        </button>
      )}

      {strip ? <TabStrip {...props} /> : <span className="tabbar__spacer" />}

      {strip && arrows && (
        <button type="button" className="tabbar__arrow" aria-label="Onglet suivant" onClick={() => onStep(1)}>
          <ChevronRight size={ICON_SM} strokeWidth={ICON_STROKE} aria-hidden />
        </button>
      )}

      {inbox && (
        <button
          type="button"
          className={`tabbar__round${inboxOpen ? " tabbar__round--on" : ""}`}
          aria-pressed={inboxOpen}
          aria-controls={tabPanelId("notifications")}
          aria-label={inboxAlert ? "Notifications, nouvelle notification" : "Notifications"}
          title="Notifications"
          onClick={onToggleInbox}
        >
          <Bell size={ICON_SM} strokeWidth={ICON_STROKE} aria-hidden />
          {inboxAlert && <span className="tabbar__dot" aria-hidden />}
        </button>
      )}

      {onOpenSettings && (
        <button type="button" className="tabbar__round" aria-label="Ouvrir les réglages" title="Réglages" onClick={onOpenSettings}>
          <Settings2 size={ICON_SM} strokeWidth={ICON_STROKE} aria-hidden />
        </button>
      )}
    </div>
  );
}

/** The tabs themselves: icons, and a pill with its label on the active one. */
function TabStrip({ tabs, current, counts, labels, onSelect, instant }: TabBarProps) {
  const pill: Transition = instant ? { duration: 0 } : { type: "spring", visualDuration: 0.28, bounce: 0.15 };
  return (
    <div className="tabbar__tabs" role="tablist" aria-label="Sections de l'île">
      {tabs.map((id) => {
        const { label, icon: Icon } = TAB_META[id];
        const selected = id === current;
        const showLabel = labels === "all" || (labels === "active" && selected);
        const count = counts[id] ?? 0;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={tabPanelId(id)}
            aria-label={showLabel ? undefined : count > 0 ? `${label}, ${count}` : label}
            title={label}
            className={`tabbar__tab${selected ? " tabbar__tab--on" : ""}${showLabel ? " tabbar__tab--labelled" : ""}`}
            onClick={() => onSelect(id)}
          >
            {selected && <motion.span layoutId="island-tab-pill" className="tabbar__pill" transition={pill} />}
            <Icon className="tabbar__icon" size={ICON_MD} strokeWidth={ICON_STROKE} aria-hidden />
            {showLabel && <span className="tabbar__label">{label}</span>}
            {count > 0 && (
              <span className="tabbar__badge" aria-hidden={!showLabel}>
                {badgeText(count)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
