//! Who receives files dropped on the island: the shelf by default, the pinned apps while
//! their page is open. Modules ask here before taking a drop, so one drop has one owner.

use serde::Deserialize;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Manager};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum DropTarget {
    #[default]
    Shelf,
    Apps,
}

/// Managed by the app; the UI switches it when the apps page opens or closes.
#[derive(Default)]
pub struct DropRouter {
    apps: AtomicBool,
}

impl DropRouter {
    pub fn set(&self, target: DropTarget) {
        self.apps.store(target == DropTarget::Apps, Ordering::Relaxed);
    }

    pub fn current(&self) -> DropTarget {
        if self.apps.load(Ordering::Relaxed) { DropTarget::Apps } else { DropTarget::Shelf }
    }
}

/// The current owner of drops (the shelf when the router is not set up).
pub fn current(app: &AppHandle) -> DropTarget {
    app.try_state::<DropRouter>().map_or(DropTarget::Shelf, |r| r.current())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_shelf_owns_drops_until_told_otherwise() {
        let router = DropRouter::default();
        assert_eq!(router.current(), DropTarget::Shelf);
        router.set(DropTarget::Apps);
        assert_eq!(router.current(), DropTarget::Apps);
        router.set(DropTarget::Shelf);
        assert_eq!(router.current(), DropTarget::Shelf);
        assert_eq!(serde_json::from_str::<DropTarget>("\"apps\"").unwrap(), DropTarget::Apps);
    }
}
