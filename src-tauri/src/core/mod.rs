//! Core of the island: configuration, geometry, window behaviour, tray and the module
//! contract. Feature code lives in `crate::modules`, never here.

pub mod apps;
pub mod clock;
pub mod config;
pub mod dock;
pub mod drop_target;
pub mod fullscreen;
pub mod geometry;
pub mod island_window;
pub mod menu_settings;
pub mod module;
pub mod preferences;
pub mod settings_window;
pub mod settings;
pub mod state;
pub mod sync;
pub mod tray;
pub mod visibility;
