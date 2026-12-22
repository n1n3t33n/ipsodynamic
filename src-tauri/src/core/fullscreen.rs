//! Detects whether a full-screen app (game, video, presentation) is in front, using the
//! shell's own notification state — the same signal Windows uses to mute its toasts.

/// Raw `QUERY_USER_NOTIFICATION_STATE` values meaning "something is full screen".
const QUNS_BUSY: i32 = 2;
const QUNS_RUNNING_D3D_FULL_SCREEN: i32 = 3;
const QUNS_PRESENTATION_MODE: i32 = 4;

/// Maps a raw shell notification state to "a full-screen app is in front".
pub fn is_fullscreen_state(raw: i32) -> bool {
    matches!(raw, QUNS_BUSY | QUNS_RUNNING_D3D_FULL_SCREEN | QUNS_PRESENTATION_MODE)
}

#[cfg(windows)]
pub fn fullscreen_app_running() -> Result<bool, String> {
    use windows::Win32::UI::Shell::SHQueryUserNotificationState;
    // SAFETY: no arguments, no pointers; the call only reads shell state.
    let state = unsafe { SHQueryUserNotificationState() }.map_err(|e| e.to_string())?;
    Ok(is_fullscreen_state(state.0))
}

#[cfg(not(windows))]
pub fn fullscreen_app_running() -> Result<bool, String> {
    Ok(false)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn busy_d3d_and_presentation_count_as_fullscreen() {
        assert!(is_fullscreen_state(2));
        assert!(is_fullscreen_state(3));
        assert!(is_fullscreen_state(4));
    }

    #[test]
    fn normal_states_do_not() {
        for raw in [1, 5, 6, 7, 0, -1] {
            assert!(!is_fullscreen_state(raw), "state {raw}");
        }
    }
}
