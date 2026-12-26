//! The island window: placement at the top of the chosen monitor and click-through
//! everywhere except over the island itself.

use super::config::AppConfig;
use super::dock::DockSettings;
use super::geometry::{cursor_over_island, dock_position, monitor_at, MonitorArea};
use super::state::IslandState;
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, WebviewWindow};

pub const ISLAND_WINDOW_LABEL: &str = "island";
pub const POINTER_EVENT: &str = "island:pointer";
const HIT_TEST_INTERVAL: Duration = Duration::from_millis(33);

/// Settings section and key of "hide from screenshots" (`catalog::behaviour`).
pub const CAPTURE_SECTION: &str = "behavior";
const HIDE_FROM_CAPTURE_KEY: &str = "hideFromCapture";

/// "Masquer des captures" on: Windows leaves the island out of screenshots, recordings and
/// screen sharing (Tauri's content protection). A failure is logged; the island still works.
pub fn apply_capture_privacy(app: &AppHandle) {
    let config = app.state::<IslandState>().config();
    let values = super::preferences::effective(&super::preferences::sections(app), &config);
    let hidden = values.get(CAPTURE_SECTION).and_then(|s| s.get(HIDE_FROM_CAPTURE_KEY)).and_then(serde_json::Value::as_bool).unwrap_or(false);
    if let Err(e) = window(app).and_then(|w| w.set_content_protected(hidden).map_err(|e| e.to_string())) {
        eprintln!("[island] cannot change the capture protection: {e}");
    }
}

pub fn window(app: &AppHandle) -> Result<WebviewWindow, String> {
    app.get_webview_window(ISLAND_WINDOW_LABEL)
        .ok_or_else(|| format!("window '{ISLAND_WINDOW_LABEL}' is missing from tauri.conf.json"))
}

/// Moves the window to the chosen edge of the configured monitor (primary as fallback),
/// inside its usable area so a bottom island stays above the taskbar.
pub fn place(window: &WebviewWindow, config: &AppConfig) -> Result<(), String> {
    let dock = DockSettings::from_config(config);
    let index = if dock.follow_cursor { cursor_monitor(window).unwrap_or(dock.monitor_index) } else { dock.monitor_index };
    place_on(window, config, index)
}

/// Same as `place`, on the monitor at `index` in the OS list.
fn place_on(window: &WebviewWindow, config: &AppConfig, index: usize) -> Result<(), String> {
    let dock = DockSettings::from_config(config);
    let monitors = window.available_monitors().map_err(|e| e.to_string())?;
    let monitor = match monitors.get(index) {
        Some(m) => m.clone(),
        None => window
            .primary_monitor()
            .map_err(|e| e.to_string())?
            .ok_or("no monitor detected")?,
    };
    let work = monitor.work_area();
    let area = MonitorArea {
        x: work.position.x,
        y: work.position.y,
        width: work.size.width,
        height: work.size.height,
    };
    let size = window.outer_size().map_err(|e| e.to_string())?;
    let offset_x = (dock.horizontal_offset * monitor.scale_factor()).round() as i32;
    let (x, y) = dock_position(area, (size.width, size.height), dock.edge, offset_x, config.top_offset);
    window.set_position(PhysicalPosition::new(x, y)).map_err(|e| e.to_string())
}

fn area_of(monitor: &tauri::Monitor) -> MonitorArea {
    MonitorArea { x: monitor.position().x, y: monitor.position().y, width: monitor.size().width, height: monitor.size().height }
}

/// The screen the mouse is on, as an index in the OS list.
fn cursor_monitor(window: &WebviewWindow) -> Option<usize> {
    let cursor = window.cursor_position().ok()?;
    let areas: Vec<MonitorArea> = window.available_monitors().ok()?.iter().map(area_of).collect();
    monitor_at((cursor.x, cursor.y), &areas)
}

const FOLLOW_INTERVAL: Duration = Duration::from_millis(500);

/// "Suivre la souris": when the mouse reaches another screen, the island moves there.
/// Costs one cursor read per half second, and nothing while the setting is off.
pub fn spawn_follow_cursor_loop(app: AppHandle) {
    thread::spawn(move || {
        let mut current: Option<usize> = None;
        loop {
            thread::sleep(FOLLOW_INTERVAL);
            let state = app.state::<IslandState>();
            if !state.is_running() {
                return;
            }
            let config = state.config();
            if !DockSettings::from_config(&config).follow_cursor {
                current = None;
                continue;
            }
            let Ok(win) = window(&app) else { return };
            let Some(index) = cursor_monitor(&win) else { continue };
            if current == Some(index) {
                continue;
            }
            current = Some(index);
            if let Err(e) = place_on(&win, &config, index) {
                eprintln!("[island] cannot follow the mouse: {e}");
            }
        }
    });
}

/// Polls the cursor and lets clicks pass through the window unless the cursor is over
/// the island. Emits `island:pointer` (bool) whenever that changes.
/// Stops as soon as the app starts shutting down.
pub fn spawn_hit_test_loop(app: AppHandle) {
    thread::spawn(move || {
        let mut inside = false;
        // The cursor is unreadable while the session is locked: report it once, not every tick.
        let mut last_error: Option<String> = None;
        loop {
            thread::sleep(HIT_TEST_INTERVAL);
            if !app.state::<IslandState>().is_running() {
                return;
            }
            let Ok(win) = window(&app) else { return };
            let now_inside = match pointer_inside(&app, &win) {
                Ok(v) => {
                    last_error = None;
                    v
                }
                Err(message) => {
                    if last_error.as_deref() != Some(message.as_str()) {
                        eprintln!("[island] hit-test failed: {message}");
                    }
                    last_error = Some(message);
                    continue;
                }
            };
            if now_inside == inside {
                continue;
            }
            inside = now_inside;
            if let Err(e) = win.set_ignore_cursor_events(!inside) {
                eprintln!("[island] cannot toggle click-through: {e}");
            }
            if let Err(e) = app.emit_to(ISLAND_WINDOW_LABEL, POINTER_EVENT, inside) {
                eprintln!("[island] cannot emit pointer event: {e}");
            }
        }
    });
}

fn pointer_inside(app: &AppHandle, win: &WebviewWindow) -> Result<bool, String> {
    let island = app.state::<IslandState>().island_rect();
    let origin = win.outer_position().map_err(|e| e.to_string())?;
    let scale = win.scale_factor().map_err(|e| e.to_string())?;
    let cursor = win.cursor_position().map_err(|e| e.to_string())?;
    Ok(cursor_over_island(island, (origin.x, origin.y), scale, (cursor.x, cursor.y)))
}
