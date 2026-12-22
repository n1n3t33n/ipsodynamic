//! The island window: placement at the top of the chosen monitor and click-through
//! everywhere except over the island itself.

use super::config::AppConfig;
use super::geometry::{cursor_over_island, top_center, MonitorArea};
use super::state::IslandState;
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, WebviewWindow};

pub const ISLAND_WINDOW_LABEL: &str = "island";
pub const POINTER_EVENT: &str = "island:pointer";
const HIT_TEST_INTERVAL: Duration = Duration::from_millis(33);

pub fn window(app: &AppHandle) -> Result<WebviewWindow, String> {
    app.get_webview_window(ISLAND_WINDOW_LABEL)
        .ok_or_else(|| format!("window '{ISLAND_WINDOW_LABEL}' is missing from tauri.conf.json"))
}

/// Moves the window to the top center of the configured monitor (primary as fallback).
pub fn place(window: &WebviewWindow, config: &AppConfig) -> Result<(), String> {
    let monitors = window.available_monitors().map_err(|e| e.to_string())?;
    let monitor = match monitors.get(config.monitor_index) {
        Some(m) => m.clone(),
        None => window
            .primary_monitor()
            .map_err(|e| e.to_string())?
            .ok_or("no monitor detected")?,
    };
    let area = MonitorArea {
        x: monitor.position().x,
        y: monitor.position().y,
        width: monitor.size().width,
    };
    let width = window.outer_size().map_err(|e| e.to_string())?.width;
    let (x, y) = top_center(area, width, config.top_offset);
    window.set_position(PhysicalPosition::new(x, y)).map_err(|e| e.to_string())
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
