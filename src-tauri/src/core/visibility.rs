//! Decides whether the island is shown, and keeps the window in sync with that decision.

use super::fullscreen::fullscreen_app_running;
use super::island_window;
use super::state::IslandState;
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Manager};

const FULLSCREEN_POLL_INTERVAL: Duration = Duration::from_millis(500);

/// The island is visible unless the user hid it, or a full-screen app runs and the
/// user asked to hide in that case.
pub fn should_show(user_hidden: bool, fullscreen_active: bool, hide_on_fullscreen: bool) -> bool {
    !user_hidden && !(fullscreen_active && hide_on_fullscreen)
}

/// Shows or hides the window according to the current state.
pub fn refresh(app: &AppHandle) -> Result<(), String> {
    let state = app.state::<IslandState>();
    let visible = should_show(
        state.is_user_hidden(),
        state.is_fullscreen_active(),
        state.config().hide_on_fullscreen,
    );
    let window = island_window::window(app)?;
    let result = if visible { window.show() } else { window.hide() };
    result.map_err(|e| e.to_string())
}

/// Polls the shell's full-screen state and refreshes visibility when it changes.
pub fn spawn_fullscreen_watch(app: AppHandle) {
    thread::spawn(move || {
        while app.state::<IslandState>().is_running() {
            match fullscreen_app_running() {
                Ok(active) => {
                    if app.state::<IslandState>().set_fullscreen_active(active) {
                        if let Err(e) = refresh(&app) {
                            eprintln!("[visibility] cannot apply full-screen change: {e}");
                        }
                    }
                }
                Err(e) => eprintln!("[visibility] full-screen query failed: {e}"),
            }
            thread::sleep(FULLSCREEN_POLL_INTERVAL);
        }
    });
}

#[cfg(test)]
mod tests {
    use super::should_show;

    #[test]
    fn shown_by_default() {
        assert!(should_show(false, false, true));
    }

    #[test]
    fn hidden_when_user_hides_it() {
        assert!(!should_show(true, false, true));
    }

    #[test]
    fn hidden_in_fullscreen_only_when_enabled() {
        assert!(!should_show(false, true, true));
        assert!(should_show(false, true, false));
    }
}
