//! Registry of feature modules. Each feature (media, system, clipboard, agents…)
//! gets its own sub-folder here and one line in `all()`.

pub mod agents;

use crate::core::module::IslandModule;

pub fn all() -> Vec<Box<dyn IslandModule>> {
    vec![Box::new(agents::AgentsModule::default())]
}
