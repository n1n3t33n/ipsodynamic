//! Reads Windows notifications (Action Center toasts) through `UserNotificationListener`.
//! Read only: notifications are never dismissed or changed.

use super::model::{self, RawNotification};
use crate::core::apps::app_label;
use crate::core::clock::filetime_to_unix_ms;
use windows::UI::Notifications::Management::{UserNotificationListener, UserNotificationListenerAccessStatus};
use windows::UI::Notifications::{KnownNotificationBindings, NotificationKinds, UserNotification};
use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

fn err(e: windows::core::Error) -> String {
    e.message().to_string()
}

fn text(value: windows::core::Result<windows::core::HSTRING>) -> Option<String> {
    value.ok().map(|s| s.to_string()).filter(|s| !s.trim().is_empty())
}

pub struct Listener(UserNotificationListener);

impl Listener {
    /// Never asks for access (that would change a Windows privacy setting): it only
    /// checks that Windows already allows apps to read notifications.
    pub fn open() -> Result<Self, String> {
        // Already initialized on this thread is fine.
        let _ = unsafe { RoInitialize(RO_INIT_MULTITHREADED) };
        let listener = UserNotificationListener::Current().map_err(err)?;
        let status = listener.GetAccessStatus().map_err(err)?;
        if status != UserNotificationListenerAccessStatus::Allowed {
            return Err(format!("Windows does not allow reading notifications ({status:?})"));
        }
        Ok(Self(listener))
    }

    pub fn read_all(&self) -> Result<Vec<RawNotification>, String> {
        let list = self.0.GetNotificationsAsync(NotificationKinds::Toast).map_err(err)?.join().map_err(err)?;
        Ok(list.into_iter().filter_map(|n| read_one(&n)).collect())
    }
}

fn texts(notification: &UserNotification) -> windows::core::Result<Vec<String>> {
    let binding = notification.Notification()?.Visual()?.GetBinding(&KnownNotificationBindings::ToastGeneric()?)?;
    Ok(binding.GetTextElements()?.into_iter().filter_map(|t| text(t.Text())).collect())
}

fn read_one(notification: &UserNotification) -> Option<RawNotification> {
    let id = notification.Id().ok()?;
    let info = notification.AppInfo().ok();
    let app_key = info
        .as_ref()
        .and_then(|i| text(i.AppUserModelId()).or_else(|| text(i.Id())))?;
    let app_name = info
        .as_ref()
        .and_then(|i| i.DisplayInfo().ok())
        .and_then(|d| text(d.DisplayName()))
        .unwrap_or_else(|| app_label(&app_key));
    let (title, body) = model::split_texts(&texts(notification).unwrap_or_default());
    let created_ms = notification.CreationTime().map(|t| filetime_to_unix_ms(t.UniversalTime)).unwrap_or(0);
    Some(RawNotification { id, app_key, app_name, title, body, created_ms })
}
