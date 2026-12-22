//! Applies a config change: updates the shared state, then persists it to disk.

use super::config::{self, AppConfig};
use super::state::IslandState;
use tauri::{AppHandle, Manager};

/// Replaces the config with `update(current)`, saves it, and returns the new value.
/// A save failure is reported but does not undo the in-memory change.
pub fn apply(app: &AppHandle, update: impl FnOnce(&AppConfig) -> AppConfig) -> AppConfig {
    let state = app.state::<IslandState>();
    let next = state.update_config(update);
    if let Some(path) = state.config_path() {
        if let Err(e) = config::save(path, &next) {
            eprintln!("[settings] cannot save {}: {e}", path.display());
        }
    }
    next
}
