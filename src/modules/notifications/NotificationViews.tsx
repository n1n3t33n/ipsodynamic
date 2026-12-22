import { badgeText, rowHeadline, rowMeta } from "./notifications";
import type { NotificationView } from "./types";
import "./notifications.css";

/** Compact island: the newest notification for a few seconds. */
export function NotificationBadge({ view }: { view: NotificationView }) {
  return (
    <div className="notif-badge" title={badgeText(view)}>
      <span className="notif-badge__dot" aria-hidden="true" />
      <span className="notif-badge__text">{badgeText(view)}</span>
    </div>
  );
}

/** Expanded island: the latest notifications of the followed apps. */
export function NotificationsPanel({ items, now }: { items: NotificationView[]; now: number }) {
  return (
    <div className="notif-panel">
      <div className="notif-header">Notifications</div>
      <ul className="notif-list">
        {items.map((item) => (
          <li key={item.key} className="notif-row">
            <div className="notif-row__line">
              <span className="notif-row__headline">{rowHeadline(item)}</span>
              <span className="notif-row__meta">{rowMeta(item, now)}</span>
            </div>
            {item.body && <div className="notif-row__body">{item.body}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Shown while the module is on but follows no app yet. */
export function NotificationsHint() {
  return (
    <div className="notif-panel">
      <div className="notif-header">Notifications</div>
      <p className="notif-hint">
        Aucune application suivie. Choisissez-les dans le menu de l'icône : Notifications › Applications suivies.
      </p>
    </div>
  );
}
