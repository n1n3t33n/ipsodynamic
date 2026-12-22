//! Shared runtime state, managed by Tauri (`app.manage(...)`).

use super::config::AppConfig;
use super::geometry::Rect;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, MutexGuard, PoisonError};

pub struct IslandState {
    /// Island bounds reported by the UI, in logical px relative to the window.
    island_rect: Mutex<Rect>,
    config: Mutex<AppConfig>,
    /// Where the config is persisted; `None` when no config directory exists.
    config_path: Option<PathBuf>,
    /// Background loops run while this is true; cleared when the app exits.
    running: AtomicBool,
    /// The user hid the island from the tray menu.
    user_hidden: AtomicBool,
    /// A full-screen app is currently in front.
    fullscreen_active: AtomicBool,
}

/// A poisoned lock only means another thread panicked mid-update; the stored value
/// is a plain snapshot, so recovering it is safe.
fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(PoisonError::into_inner)
}

impl IslandState {
    pub fn new(config: AppConfig, config_path: Option<PathBuf>) -> Self {
        Self {
            island_rect: Mutex::new(Rect::default()),
            config: Mutex::new(config),
            config_path,
            running: AtomicBool::new(true),
            user_hidden: AtomicBool::new(false),
            fullscreen_active: AtomicBool::new(false),
        }
    }

    pub fn island_rect(&self) -> Rect {
        *lock(&self.island_rect)
    }

    pub fn set_island_rect(&self, rect: Rect) {
        *lock(&self.island_rect) = rect;
    }

    pub fn config(&self) -> AppConfig {
        lock(&self.config).clone()
    }

    /// Replaces the config with `update(current)` and returns the new value.
    pub fn update_config(&self, update: impl FnOnce(&AppConfig) -> AppConfig) -> AppConfig {
        let mut guard = lock(&self.config);
        let next = update(&guard);
        *guard = next.clone();
        next
    }

    pub fn config_path(&self) -> Option<&PathBuf> {
        self.config_path.as_ref()
    }

    pub fn is_running(&self) -> bool {
        self.running.load(Ordering::Relaxed)
    }

    pub fn stop(&self) {
        self.running.store(false, Ordering::Relaxed);
    }

    pub fn is_user_hidden(&self) -> bool {
        self.user_hidden.load(Ordering::Relaxed)
    }

    pub fn set_user_hidden(&self, hidden: bool) {
        self.user_hidden.store(hidden, Ordering::Relaxed);
    }

    pub fn is_fullscreen_active(&self) -> bool {
        self.fullscreen_active.load(Ordering::Relaxed)
    }

    /// Records the full-screen state; returns true when it changed.
    pub fn set_fullscreen_active(&self, active: bool) -> bool {
        self.fullscreen_active.swap(active, Ordering::Relaxed) != active
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn state() -> IslandState {
        IslandState::new(AppConfig::default(), None)
    }

    #[test]
    fn island_rect_round_trips() {
        let state = state();
        assert_eq!(state.island_rect(), Rect::default());
        state.set_island_rect(Rect::new(1.0, 2.0, 3.0, 4.0));
        assert_eq!(state.island_rect(), Rect::new(1.0, 2.0, 3.0, 4.0));
    }

    #[test]
    fn update_config_replaces_and_returns_the_new_value() {
        let state = state();
        let next = state.update_config(|c| c.with_monitor(1));
        assert_eq!(next.monitor_index, 1);
        assert_eq!(state.config().monitor_index, 1);
    }

    #[test]
    fn stop_ends_running() {
        let state = state();
        assert!(state.is_running());
        state.stop();
        assert!(!state.is_running());
    }

    #[test]
    fn fullscreen_change_is_reported_once() {
        let state = state();
        assert!(state.set_fullscreen_active(true));
        assert!(!state.set_fullscreen_active(true));
        assert!(state.set_fullscreen_active(false));
    }
}
