use crate::core::dock::POSITION_SECTION;
use crate::core::island_window;
use crate::core::preferences::{self, schema::Section, Values};
use crate::core::settings_window;
use crate::core::state::IslandState;
use serde_json::Value;
use tauri::{AppHandle, Manager, State};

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
    let values = preferences::set(&app, &section, &key, &value)?;
    if section == POSITION_SECTION {
        replace_island(&app);
    }
    Ok(values)
}

#[tauri::command]
pub fn reset_settings(app: AppHandle, section: Option<String>) -> Result<Values, String> {
    let values = preferences::reset(&app, section.as_deref())?;
    if section.as_deref().is_none_or(|id| id == POSITION_SECTION) {
        replace_island(&app);
    }
    Ok(values)
}

/// Moves the island right away when its position changes. A failure is logged: the value is
/// saved anyway and applies at the next start.
fn replace_island(app: &AppHandle) {
    let config = app.state::<IslandState>().config();
    if let Err(e) = island_window::window(app).and_then(|w| island_window::place(&w, &config)) {
        eprintln!("[settings] cannot move the island: {e}");
    }
}

/// Async so the window is not built on the main thread (see `settings_window::open_later`).
#[tauri::command]
pub async fn open_settings(app: AppHandle) -> Result<(), String> {
    settings_window::open(&app)
}
