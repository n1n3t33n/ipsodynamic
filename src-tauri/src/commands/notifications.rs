use crate::modules::notifications::model::NotificationsState;
use crate::modules::notifications::NotificationsShared;
use std::sync::Arc;
use tauri::{AppHandle, Manager};

/// Followed notifications already reduced to the chosen detail level
/// (inactive and empty while the module is off).
#[tauri::command]
pub fn get_notifications(app: AppHandle) -> NotificationsState {
    app.try_state::<Arc<NotificationsShared>>().map(|s| s.current(&app)).unwrap_or_default()
}
