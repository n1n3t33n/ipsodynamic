use crate::core::dock::POSITION_SECTION;
use crate::core::island_window;
use crate::core::menu_settings;
use crate::core::module::ModuleRegistry;
use crate::core::tray;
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
    if section == island_window::CAPTURE_SECTION {
        island_window::apply_capture_privacy(&app);
    }
    if section == menu_settings::SECTION {
        menu_settings::apply(&app);
    }
    notify_modules(&app, Some(&section));
    Ok(values)
}

#[tauri::command]
pub fn reset_settings(app: AppHandle, section: Option<String>) -> Result<Values, String> {
    let values = preferences::reset(&app, section.as_deref())?;
    if section.as_deref().is_none_or(|id| id == POSITION_SECTION) {
        replace_island(&app);
    }
    if section.as_deref().is_none_or(|id| id == island_window::CAPTURE_SECTION) {
        island_window::apply_capture_privacy(&app);
    }
    if section.as_deref().is_none_or(|id| id == menu_settings::SECTION) {
        menu_settings::apply(&app);
    }
    notify_modules(&app, section.as_deref());
    Ok(values)
}

/// Moves the island right away when its position changes. A failure is logged: the value is
/// saved anyway and applies at the next start.
fn replace_island(app: &AppHandle) {
    let config = app.state::<IslandState>().config();
    if let Err(e) = island_window::window(app).and_then(|w| island_window::place(&w, &config)) {
        eprintln!("[settings] cannot move the island: {e}");
    }
    tray::sync_monitors(app);
}

/// Tells the module that owns the section (every module on a full reset) to apply it now.
fn notify_modules(app: &AppHandle, section: Option<&str>) {
    let Some(registry) = app.try_state::<ModuleRegistry>() else { return };
    registry
        .modules()
        .iter()
        .filter(|m| section.is_none_or(|id| id == m.id()))
        .for_each(|m| m.settings_changed(app));
}

/// Async so the window is not built on the main thread (see `settings_window::open_later`).
#[tauri::command]
pub async fn open_settings(app: AppHandle) -> Result<(), String> {
    settings_window::open(&app)
}
