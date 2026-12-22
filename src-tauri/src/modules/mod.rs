//! Registry of feature modules. Each future feature (media, system, clipboard, agents…)
//! gets its own sub-folder here and one line in `all()`.

use crate::core::module::IslandModule;

pub fn all() -> Vec<Box<dyn IslandModule>> {
    Vec::new()
}
