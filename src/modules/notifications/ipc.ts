/** Bridge to the Rust notifications module (read only: nothing is sent back). */
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { NotificationsState, NotificationView } from "./types";

export function getNotifications(): Promise<NotificationsState> {
  return invoke<NotificationsState>("get_notifications");
}

export function onNotificationsState(handler: (state: NotificationsState) => void): Promise<UnlistenFn> {
  return listen<NotificationsState>("notifications:state", (event) => handler(event.payload));
}

/** A new notification from a followed app. */
export function onNewNotification(handler: (view: NotificationView) => void): Promise<UnlistenFn> {
  return listen<NotificationView>("notifications:new", (event) => handler(event.payload));
}
