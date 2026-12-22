//! Pure geometry helpers: no Tauri types here, so everything is unit-testable.

use serde::{Deserialize, Serialize};

/// Axis-aligned rectangle. Units depend on the caller (logical CSS px or physical px).
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

impl Rect {
    pub const fn new(x: f64, y: f64, width: f64, height: f64) -> Self {
        Self { x, y, width, height }
    }

    /// True when the point lies inside the rectangle (edges included).
    pub fn contains(&self, px: f64, py: f64) -> bool {
        px >= self.x && px <= self.x + self.width && py >= self.y && py <= self.y + self.height
    }

    /// Returns a copy scaled by `factor` (logical → physical conversion).
    pub fn scaled(&self, factor: f64) -> Self {
        Self::new(self.x * factor, self.y * factor, self.width * factor, self.height * factor)
    }

    /// Returns a copy moved by (`dx`, `dy`).
    pub fn translated(&self, dx: f64, dy: f64) -> Self {
        Self::new(self.x + dx, self.y + dy, self.width, self.height)
    }

    /// A rectangle is usable for hit-testing only if it has a positive, finite area.
    pub fn is_valid(&self) -> bool {
        [self.x, self.y, self.width, self.height].iter().all(|v| v.is_finite())
            && self.width > 0.0
            && self.height > 0.0
    }
}

/// Monitor area in physical pixels.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct MonitorArea {
    pub x: i32,
    pub y: i32,
    pub width: u32,
}

/// Top-left position (physical px) that centers a window horizontally at the top of a monitor.
pub fn top_center(monitor: MonitorArea, window_width: u32, top_offset: i32) -> (i32, i32) {
    let free_space = i64::from(monitor.width) - i64::from(window_width);
    let x = i64::from(monitor.x) + free_space / 2;
    (x as i32, monitor.y + top_offset)
}

/// Whether the cursor (desktop physical px) is over the island.
/// `island` is in logical px relative to the window; `window_origin` is the window's
/// physical top-left corner on the desktop.
pub fn cursor_over_island(
    island: Rect,
    window_origin: (i32, i32),
    scale_factor: f64,
    cursor: (f64, f64),
) -> bool {
    if !island.is_valid() || !scale_factor.is_finite() || scale_factor <= 0.0 {
        return false;
    }
    island
        .scaled(scale_factor)
        .translated(f64::from(window_origin.0), f64::from(window_origin.1))
        .contains(cursor.0, cursor.1)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn contains_includes_edges_and_excludes_outside() {
        let r = Rect::new(10.0, 10.0, 100.0, 20.0);
        assert!(r.contains(10.0, 10.0));
        assert!(r.contains(110.0, 30.0));
        assert!(r.contains(50.0, 20.0));
        assert!(!r.contains(9.9, 20.0));
        assert!(!r.contains(50.0, 30.1));
    }

    #[test]
    fn scaled_and_translated_return_new_rects() {
        let r = Rect::new(1.0, 2.0, 3.0, 4.0);
        assert_eq!(r.scaled(2.0), Rect::new(2.0, 4.0, 6.0, 8.0));
        assert_eq!(r.translated(10.0, -2.0), Rect::new(11.0, 0.0, 3.0, 4.0));
        assert_eq!(r, Rect::new(1.0, 2.0, 3.0, 4.0), "original must be unchanged");
    }

    #[test]
    fn invalid_rects_are_rejected() {
        assert!(!Rect::new(0.0, 0.0, 0.0, 10.0).is_valid());
        assert!(!Rect::new(0.0, 0.0, 10.0, -1.0).is_valid());
        assert!(!Rect::new(f64::NAN, 0.0, 10.0, 10.0).is_valid());
        assert!(Rect::new(0.0, 0.0, 1.0, 1.0).is_valid());
    }

    #[test]
    fn top_center_centers_on_monitor() {
        let monitor = MonitorArea { x: 0, y: 0, width: 1920 };
        assert_eq!(top_center(monitor, 520, 0), (700, 0));
    }

    #[test]
    fn top_center_handles_secondary_monitor_offset() {
        let monitor = MonitorArea { x: -1280, y: 100, width: 1280 };
        assert_eq!(top_center(monitor, 480, 8), (-880, 108));
    }

    #[test]
    fn cursor_over_island_accounts_for_scale_and_origin() {
        // Island at logical (170, 0) size 180x36 in a window at physical (700, 0), scale 1.5.
        let island = Rect::new(170.0, 0.0, 180.0, 36.0);
        // Physical island spans x 955..1225, y 0..54.
        assert!(cursor_over_island(island, (700, 0), 1.5, (960.0, 10.0)));
        assert!(!cursor_over_island(island, (700, 0), 1.5, (940.0, 10.0)));
        assert!(!cursor_over_island(island, (700, 0), 1.5, (960.0, 60.0)));
    }

    #[test]
    fn cursor_over_island_is_false_for_unusable_input() {
        let island = Rect::new(0.0, 0.0, 10.0, 10.0);
        assert!(!cursor_over_island(Rect::default(), (0, 0), 1.0, (1.0, 1.0)));
        assert!(!cursor_over_island(island, (0, 0), 0.0, (1.0, 1.0)));
    }
}
