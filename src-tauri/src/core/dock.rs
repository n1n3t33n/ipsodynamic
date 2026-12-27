//! Where the island sits on its monitor, read from the "position" settings section.

use super::config::AppConfig;
use super::geometry::DockEdge;
use serde_json::Value;

/// Settings section that holds the island's position (see `preferences::catalog`).
pub const POSITION_SECTION: &str = "position";
/// The sideways offset stays within what the settings window allows.
const MAX_OFFSET_PX: f64 = 400.0;

/// Position chosen by the user, in logical px.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct DockSettings {
    pub edge: DockEdge,
    pub horizontal_offset: f64,
    /// Index in the OS screen list (the primary screen is used when it is gone).
    pub monitor_index: usize,
    /// The island moves to the screen the mouse is on.
    pub follow_cursor: bool,
}

impl DockSettings {
    /// Reads the saved values; anything missing or odd keeps the default (top, centered).
    pub fn from_config(config: &AppConfig) -> Self {
        let section = config.module_setting(POSITION_SECTION);
        let edge = match section.and_then(|s| s.get("edge")).and_then(Value::as_str) {
            Some("bottom") => DockEdge::Bottom,
            Some("left") => DockEdge::Left,
            Some("right") => DockEdge::Right,
            _ => DockEdge::Top,
        };
        let horizontal_offset = section
            .and_then(|s| s.get("horizontalOffset"))
            .and_then(Value::as_f64)
            .filter(|v| v.is_finite())
            .map_or(0.0, |v| v.clamp(-MAX_OFFSET_PX, MAX_OFFSET_PX));
        // Before the settings window had it, the choice lived in `monitorIndex` (tray menu).
        let monitor_index = section
            .and_then(|s| s.get("monitor"))
            .and_then(Value::as_str)
            .and_then(|v| v.parse().ok())
            .unwrap_or(config.monitor_index);
        let follow_cursor = section.and_then(|s| s.get("followCursor")).and_then(Value::as_bool).unwrap_or(false);
        Self { edge, horizontal_offset, monitor_index, follow_cursor }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn defaults_to_the_top_center() {
        let dock = DockSettings::from_config(&AppConfig::default());
        assert_eq!(dock, DockSettings { edge: DockEdge::Top, horizontal_offset: 0.0, monitor_index: 0, follow_cursor: false });
    }

    #[test]
    fn reads_the_saved_edge_and_offset() {
        let config = AppConfig::default().with_module_setting(POSITION_SECTION, json!({ "edge": "bottom", "horizontalOffset": -120 }));
        assert_eq!(
            DockSettings::from_config(&config),
            DockSettings { edge: DockEdge::Bottom, horizontal_offset: -120.0, monitor_index: 0, follow_cursor: false }
        );
    }

    #[test]
    fn reads_the_screen_and_falls_back_to_the_old_tray_choice() {
        let legacy = AppConfig::default().with_monitor(2);
        assert_eq!(DockSettings::from_config(&legacy).monitor_index, 2);
        let chosen = legacy.with_module_setting(POSITION_SECTION, json!({ "monitor": "1" }));
        assert_eq!(DockSettings::from_config(&chosen).monitor_index, 1);
    }

    #[test]
    fn clamps_an_out_of_range_offset() {
        let config = AppConfig::default().with_module_setting(POSITION_SECTION, json!({ "horizontalOffset": 9000 }));
        assert_eq!(DockSettings::from_config(&config).horizontal_offset, MAX_OFFSET_PX);
    }
}
