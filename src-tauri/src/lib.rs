mod commands;
mod core;
mod modules;

use crate::core::config::{self, AppConfig, CONFIG_FILE_NAME};
use crate::core::module::{self, ModuleRegistry};
use crate::core::{island_window, settings_window, state::IslandState, tray, visibility};
use std::path::PathBuf;
use tauri::{App, Manager, RunEvent};
use tauri_plugin_autostart::MacosLauncher;

/// `ipsodynamic --settings` opens the settings window at startup.
const SETTINGS_FLAG: &str = "--settings";

fn config_path(app: &App) -> Option<PathBuf> {
    match app.path().app_config_dir() {
        Ok(dir) => Some(dir.join(CONFIG_FILE_NAME)),
        Err(e) => {
            eprintln!("[config] no config directory ({e}); settings will not be saved");
            None
        }
    }
}

fn load_config(path: Option<&PathBuf>) -> AppConfig {
    let Some(path) = path else { return AppConfig::default() };
    config::load(path).unwrap_or_else(|e| {
        eprintln!("[config] {} unreadable ({e}); using defaults", path.display());
        AppConfig::default()
    })
}

fn setup(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    let path = config_path(app);
    let config = load_config(path.as_ref());
    app.manage(IslandState::new(config.clone(), path));
    app.manage(core::drop_target::DropRouter::default());
    app.manage(std::sync::Arc::new(modules::weather::WeatherService::default()));

    let handle = app.handle().clone();
    let window = island_window::window(&handle)?;
    island_window::place(&window, &config)?;
    window.set_ignore_cursor_events(true)?;
    visibility::refresh(&handle)?;
    island_window::apply_capture_privacy(&handle);
    island_window::spawn_hit_test_loop(handle.clone());
    island_window::spawn_follow_cursor_loop(handle.clone());
    visibility::spawn_fullscreen_watch(handle.clone());

    let registry = ModuleRegistry::new(modules::all());
    for (id, error) in module::start_enabled(registry.modules(), &config, &handle) {
        eprintln!("[module:{id}] failed to start: {error}");
    }
    app.manage(registry);
    tray::install(&handle)?;
    core::menu_settings::record(&handle);
    if std::env::args().any(|arg| arg == SETTINGS_FLAG) {
        settings_window::open_later(&handle);
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, None))
        .plugin(tauri_plugin_opener::init())
        .setup(setup)
        .invoke_handler(tauri::generate_handler![
            commands::island::get_config,
            commands::island::set_island_rect,
            commands::island::hide_island,
            commands::agents::get_agent_sessions,
            commands::media::get_media_state,
            commands::media::media_control,
            commands::media::get_lyrics,
            commands::media::open_lyrics_search,
            commands::system::get_system_state,
            commands::system::system_control,
            commands::system::system_watch,
            commands::system::get_audio_apps,
            commands::system::get_audio_outputs,
            commands::weather::get_weather,
            commands::clipboard::get_clipboard_history,
            commands::clipboard::clipboard_copy,
            commands::clipboard::clipboard_remove,
            commands::clipboard::clipboard_clear,
            commands::shelf::get_shelf,
            commands::shelf::shelf_drag_out,
            commands::shelf::shelf_remove,
            commands::shelf::shelf_clear,
            commands::shelf::shelf_paste,
            commands::agents::agents_test_notice,
            commands::shelf::shelf_bundle,
            commands::notifications::get_notifications,
            commands::notes::get_note,
            commands::notes::set_note,
            commands::assistants::get_assistants,
            commands::assistants::assistant_toggle,
            commands::shortcuts::get_apps,
            commands::shortcuts::apps_open,
            commands::shortcuts::apps_add,
            commands::shortcuts::apps_remove,
            commands::shortcuts::apps_reorder,
            commands::shortcuts::apps_reset,
            commands::shortcuts::set_drop_target,
            commands::settings::get_settings_schema,
            commands::settings::get_settings,
            commands::settings::set_setting,
            commands::settings::reset_settings,
            commands::settings::open_settings,
        ])
        .build(tauri::generate_context!())
        .expect("error while building ipsodynamic")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                if let Some(state) = app.try_state::<IslandState>() {
                    state.stop();
                }
                if let Some(registry) = app.try_state::<ModuleRegistry>() {
                    registry.stop_all();
                }
            }
        });
}
