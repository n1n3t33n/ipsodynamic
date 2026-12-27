use crate::modules::assistants::{self, model::Assistant};
use tauri::AppHandle;

/// The assistants of the tab (empty while the module is off).
#[tauri::command]
pub fn get_assistants(app: AppHandle) -> Vec<Assistant> {
    assistants::list(&app)
}

/// Shows or hides the drawer of a listed assistant. Async: building a window from a
/// synchronous command can deadlock on Windows (wry#583).
#[tauri::command]
pub async fn assistant_toggle(app: AppHandle, label: String) -> Result<(), String> {
    assistants::toggle(&app, &label)
}
