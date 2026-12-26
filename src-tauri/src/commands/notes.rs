use crate::modules::notes;
use tauri::AppHandle;

/// The quick note (empty while the module is off).
#[tauri::command]
pub fn get_note(app: AppHandle) -> String {
    notes::read(&app)
}

/// Saves the quick note; returns it as saved (cleaned and capped in Rust).
#[tauri::command]
pub fn set_note(app: AppHandle, text: String) -> Result<String, String> {
    notes::write(&app, &text)
}
