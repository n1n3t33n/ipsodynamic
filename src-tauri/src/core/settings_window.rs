//! The settings window: created on demand from the tray, focused if already open.

use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

pub const LABEL: &str = "settings";
const WIDTH: f64 = 860.0;
const HEIGHT: f64 = 620.0;
const MIN_WIDTH: f64 = 640.0;
const MIN_HEIGHT: f64 = 460.0;

/// Opens the window from a background task: on Windows, building a window inside a menu
/// handler or a synchronous command can deadlock (wry#583).
pub fn open_later(app: &AppHandle) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        if let Err(e) = open(&app) {
            eprintln!("[settings] cannot open the window: {e}");
        }
    });
}

pub fn open(app: &AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(LABEL) {
        window.unminimize().map_err(|e| e.to_string())?;
        window.show().map_err(|e| e.to_string())?;
        return window.set_focus().map_err(|e| e.to_string());
    }
    // Same bundle as the island; the front end picks the view from the window label.
    WebviewWindowBuilder::new(app, LABEL, WebviewUrl::App("index.html".into()))
        .title("Réglages — ipsodynamic")
        .inner_size(WIDTH, HEIGHT)
        .min_inner_size(MIN_WIDTH, MIN_HEIGHT)
        .center()
        .focused(true)
        .build()
        .map(|_| ())
        .map_err(|e| e.to_string())
}
