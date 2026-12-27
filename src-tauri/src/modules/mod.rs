//! Registry of feature modules. Each feature (media, system, clipboard, agents…)
//! gets its own sub-folder here and one line in `all()`.

pub mod agents;
pub mod assistants;
pub mod clipboard;
pub mod media;
pub mod notes;
pub mod notifications;
pub mod shelf;
pub mod shortcuts;
pub mod system;
pub mod timers;
/// A service for the overview hub, not an island module (absent from `all()`).
pub mod weather;

use crate::core::module::IslandModule;

pub fn all() -> Vec<Box<dyn IslandModule>> {
    vec![
        Box::new(media::MediaModule::default()),
        Box::new(system::SystemModule::default()),
        Box::new(clipboard::ClipboardModule::default()),
        Box::new(shelf::ShelfModule::default()),
        Box::new(notifications::NotificationsModule::default()),
        Box::new(agents::AgentsModule::default()),
        Box::new(timers::TimersModule),
        Box::new(notes::NotesModule),
        Box::new(shortcuts::ShortcutsModule::default()),
        Box::new(assistants::AssistantsModule),
    ]
}
