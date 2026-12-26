//! Settings that also live in the notification-area menu (start with Windows, hide in full
//! screen). The menu and the settings window both go through here, so they always agree.

use super::state::IslandState;
use super::{preferences, settings, tray, visibility};
use serde_json::{json, Value};
use tauri::{AppHandle, Manager};
use tauri_plugin_autostart::ManagerExt;

pub const SECTION: &str = "behavior";
const AUTOSTART: &str = "autostart";
const HIDE_FULLSCREEN: &str = "hideOnFullscreen";

fn stored(app: &AppHandle, key: &str) -> Option<bool> {
    let values = preferences::effective(&preferences::sections(app), &app.state::<IslandState>().config());
    values.get(SECTION).and_then(|s| s.get(key)).and_then(Value::as_bool)
}

/// After a change in the settings window: Windows and the config follow, then the menu.
pub fn apply(app: &AppHandle) {
    let launcher = app.autolaunch();
    if let Some(wanted) = stored(app, AUTOSTART)
        && launcher.is_enabled().ok() != Some(wanted)
    {
        let result = if wanted { launcher.enable() } else { launcher.disable() };
        if let Err(e) = result {
            eprintln!("[settings] cannot change the start with Windows: {e}");
        }
    }
    if let Some(wanted) = stored(app, HIDE_FULLSCREEN)
        && app.state::<IslandState>().config().hide_on_fullscreen != wanted
    {
        settings::apply(app, |c| c.with_hide_on_fullscreen(wanted));
        if let Err(e) = visibility::refresh(app) {
            eprintln!("[settings] cannot refresh the island: {e}");
        }
    }
    tray::sync_toggles(app);
}

/// At start and after a menu click: the settings window shows the real state.
pub fn record(app: &AppHandle) {
    let actual = [
        (AUTOSTART, app.autolaunch().is_enabled().unwrap_or(false)),
        (HIDE_FULLSCREEN, app.state::<IslandState>().config().hide_on_fullscreen),
    ];
    for (key, value) in actual {
        if stored(app, key) != Some(value)
            && let Err(e) = preferences::set(app, SECTION, key, &json!(value))
        {
            eprintln!("[settings] cannot record {key}: {e}");
        }
    }
}

/// A swipe dismissed the island: hidden until "Afficher l'île" in the menu.
pub fn hide_island(app: &AppHandle) -> Result<(), String> {
    app.state::<IslandState>().set_user_hidden(true);
    tray::sync_toggles(app);
    visibility::refresh(app)
}
