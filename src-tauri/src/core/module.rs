//! Feature modules (media, system, agents…) plug in through this contract.
//! Adding a feature = adding a module in `crate::modules` and listing it there.

use super::config::AppConfig;
use tauri::AppHandle;

pub trait IslandModule: Send + Sync {
    /// Stable identifier, also used as the key in `AppConfig::modules`.
    fn id(&self) -> &'static str;

    /// Starts background work (listeners, threads). Must not block.
    fn start(&self, app: &AppHandle) -> Result<(), String>;

    /// Releases resources. Default: nothing to release.
    fn stop(&self) {}
}

/// Selects the modules the user enabled, in registration order.
pub fn enabled_modules<'a>(
    modules: &'a [Box<dyn IslandModule>],
    config: &AppConfig,
) -> Vec<&'a dyn IslandModule> {
    modules
        .iter()
        .filter(|m| config.is_module_enabled(m.id()))
        .map(|m| m.as_ref())
        .collect()
}

/// Starts every enabled module. A failing module is reported and skipped,
/// so one broken feature never prevents the island from starting.
pub fn start_enabled(
    modules: &[Box<dyn IslandModule>],
    config: &AppConfig,
    app: &AppHandle,
) -> Vec<(&'static str, String)> {
    enabled_modules(modules, config)
        .into_iter()
        .filter_map(|m| m.start(app).err().map(|e| (m.id(), e)))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Fake(&'static str);

    impl IslandModule for Fake {
        fn id(&self) -> &'static str {
            self.0
        }
        fn start(&self, _app: &AppHandle) -> Result<(), String> {
            Ok(())
        }
    }

    fn registry() -> Vec<Box<dyn IslandModule>> {
        vec![Box::new(Fake("media")), Box::new(Fake("system")), Box::new(Fake("agents"))]
    }

    #[test]
    fn nothing_is_enabled_by_default() {
        let modules = registry();
        assert!(enabled_modules(&modules, &AppConfig::default()).is_empty());
    }

    #[test]
    fn only_enabled_modules_are_selected_in_order() {
        let modules = registry();
        let cfg = AppConfig::default()
            .with_module("agents", true)
            .with_module("media", true)
            .with_module("system", false);
        let ids: Vec<_> = enabled_modules(&modules, &cfg).iter().map(|m| m.id()).collect();
        assert_eq!(ids, vec!["media", "agents"]);
    }
}
