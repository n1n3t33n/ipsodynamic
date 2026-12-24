use crate::core::preferences::{self, schema::Section, Values};
use crate::core::settings_window;
use crate::core::state::IslandState;
use serde_json::Value;
use tauri::{AppHandle, State};

#[tauri::command]
pub fn get_settings_schema(app: AppHandle) -> Vec<Section> {
    preferences::sections(&app)
}

#[tauri::command]
pub fn get_settings(app: AppHandle, state: State<'_, IslandState>) -> Values {
    preferences::effective(&preferences::sections(&app), &state.config())
}

/// The value is checked against the schema in Rust; the UI's own checks are only a convenience.
#[tauri::command]
pub fn set_setting(app: AppHandle, section: String, key: String, value: Value) -> Result<Values, String> {
    preferences::set(&app, &section, &key, &value)
}

#[tauri::command]
pub fn reset_settings(app: AppHandle, section: Option<String>) -> Result<Values, String> {
    preferences::reset(&app, section.as_deref())
}

/// Async so the window is not built on the main thread (see `settings_window::open_later`).
#[tauri::command]
pub async fn open_settings(app: AppHandle) -> Result<(), String> {
    settings_window::open(&app)
}
