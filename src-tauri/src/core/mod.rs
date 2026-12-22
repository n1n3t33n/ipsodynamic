//! Core of the island: configuration, geometry, window behaviour, tray and the module
//! contract. Feature code lives in `crate::modules`, never here.

pub mod appearance;
pub mod apps;
pub mod clock;
pub mod config;
pub mod fullscreen;
pub mod geometry;
pub mod island_window;
pub mod module;
pub mod settings;
pub mod state;
pub mod sync;
pub mod tray;
pub mod visibility;
