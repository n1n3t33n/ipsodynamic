/** Mirrors `modules::notifications::model::NotificationView`, already reduced by Rust to
 *  the detail level chosen in the tray menu: hidden fields arrive as null. */
export interface NotificationView {
  key: string;
  app: string;
  title: string | null;
  body: string | null;
  createdMs: number;
}

/** Mirrors `NotificationsState`. */
export interface NotificationsState {
  active: boolean;
  followedCount: number;
  items: NotificationView[];
}
