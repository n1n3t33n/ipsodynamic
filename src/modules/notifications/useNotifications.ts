import { useEffect, useState } from "react";
import { getNotifications, onNewNotification, onNotificationsState } from "./ipc";
import { BADGE_VISIBLE_MS, EMPTY_STATE } from "./notifications";
import type { NotificationsState, NotificationView } from "./types";

const AGE_REFRESH_MS = 30_000;

function release(unlisten: Promise<() => void>) {
  unlisten.then((stop) => stop()).catch((e) => console.error("[notifications] unlisten failed", e));
}

/** Controller: mirrors the followed notifications and keeps the newest one for a moment. */
export function useNotifications() {
  const [state, setState] = useState<NotificationsState>(EMPTY_STATE);
  const [fresh, setFresh] = useState<NotificationView | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let live = true;
    const stateListener = onNotificationsState((next) => live && setState(next));
    const newListener = onNewNotification((next) => live && setFresh(next));
    getNotifications()
      .then((initial) => live && setState(initial))
      .catch((e) => console.error("[notifications] cannot load state", e));
    return () => {
      live = false;
      release(stateListener);
      release(newListener);
    };
  }, []);

  useEffect(() => {
    if (!fresh) return;
    const timer = window.setTimeout(() => setFresh(null), BADGE_VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [fresh]);

  const hasItems = state.items.length > 0;
  useEffect(() => {
    if (!hasItems) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), AGE_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [hasItems, state]);

  // Turning the module off drops the badge too.
  const visibleFresh = state.active ? fresh : null;
  return { state, fresh: visibleFresh, now };
}
