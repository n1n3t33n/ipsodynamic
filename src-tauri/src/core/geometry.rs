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

/// Index of the monitor whose whole area holds the point (physical px), if any.
pub fn monitor_at(point: (f64, f64), monitors: &[MonitorArea]) -> Option<usize> {
    monitors.iter().position(|m| {
        let (x, y) = point;
        x >= f64::from(m.x) && x < f64::from(m.x) + f64::from(m.width) && y >= f64::from(m.y) && y < f64::from(m.y) + f64::from(m.height)
    })
}

/// Usable area of a monitor (without the taskbar), in physical pixels.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct MonitorArea {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

/// Screen edge the island hangs from.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DockEdge {
    Top,
    Bottom,
    Left,
    Right,
}

/// Top-left position (physical px) of the island window: centered on the edge, moved along it
/// by `offset` (physical px, kept on the monitor), `edge_offset` px away from the edge.
pub fn dock_position(area: MonitorArea, window: (u32, u32), edge: DockEdge, offset: i32, edge_offset: i32) -> (i32, i32) {
    let along = |free: i64, start: i32| (free.max(0) / 2 + i64::from(offset)).clamp(0, free.max(0)) + i64::from(start);
    let free_x = i64::from(area.width) - i64::from(window.0);
    let free_y = i64::from(area.height) - i64::from(window.1);
    let gap = i64::from(edge_offset);
    let (x, y) = match edge {
        DockEdge::Top => (along(free_x, area.x), i64::from(area.y) + gap),
        DockEdge::Bottom => (along(free_x, area.x), i64::from(area.y) + free_y - gap),
        DockEdge::Left => (i64::from(area.x) + gap, along(free_y, area.y)),
        DockEdge::Right => (i64::from(area.x) + free_x - gap, along(free_y, area.y)),
    };
    (x as i32, y as i32)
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
    fn monitor_at_finds_the_screen_under_the_point() {
        let left = MonitorArea { x: 0, y: 0, width: 1920, height: 1080 };
        let right = MonitorArea { x: 1920, y: 0, width: 2560, height: 1440 };
        assert_eq!(monitor_at((100.0, 100.0), &[left, right]), Some(0));
        assert_eq!(monitor_at((1920.0, 50.0), &[left, right]), Some(1));
        assert_eq!(monitor_at((-5.0, 50.0), &[left, right]), None);
    }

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
    fn dock_position_centers_on_the_top_edge() {
        let monitor = MonitorArea { x: 0, y: 0, width: 1920, height: 1040 };
        assert_eq!(dock_position(monitor, (520, 460), DockEdge::Top, 0, 0), (700, 0));
    }

    #[test]
    fn dock_position_handles_secondary_monitor_offset() {
        let monitor = MonitorArea { x: -1280, y: 100, width: 1280, height: 1000 };
        assert_eq!(dock_position(monitor, (480, 460), DockEdge::Top, 0, 8), (-880, 108));
    }

    #[test]
    fn dock_position_sits_above_the_taskbar_at_the_bottom() {
        let monitor = MonitorArea { x: 0, y: 0, width: 1920, height: 1032 };
        assert_eq!(dock_position(monitor, (520, 460), DockEdge::Bottom, 0, 0), (700, 572));
    }

    #[test]
    fn dock_position_moves_sideways_but_stays_on_the_monitor() {
        let monitor = MonitorArea { x: 0, y: 0, width: 1920, height: 1040 };
        assert_eq!(dock_position(monitor, (520, 460), DockEdge::Top, 300, 0), (1000, 0));
        assert_eq!(dock_position(monitor, (520, 460), DockEdge::Top, -5000, 0), (0, 0));
        assert_eq!(dock_position(monitor, (520, 460), DockEdge::Top, 5000, 0), (1400, 0));
    }

    #[test]
    fn side_edges_center_vertically_and_move_along_the_edge() {
        let monitor = MonitorArea { x: 0, y: 0, width: 1920, height: 1032 };
        assert_eq!(dock_position(monitor, (520, 700), DockEdge::Left, 0, 0), (0, 166));
        assert_eq!(dock_position(monitor, (520, 700), DockEdge::Right, 0, 0), (1400, 166));
        assert_eq!(dock_position(monitor, (520, 700), DockEdge::Right, -100, 0), (1400, 66));
        assert_eq!(dock_position(monitor, (520, 700), DockEdge::Left, 5000, 0), (0, 332));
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
