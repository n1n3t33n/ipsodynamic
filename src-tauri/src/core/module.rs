//! Feature modules (media, system, agents…) plug in through this contract.
//! Adding a feature = adding a module in `crate::modules` and listing it there.

use super::config::AppConfig;
use super::preferences::schema::Section;
use super::settings;
use tauri::menu::Submenu;
use tauri::{AppHandle, Emitter, Manager, Wry};

/// Emitted with the map of enabled modules whenever one is turned on or off.
pub const MODULES_CHANGED_EVENT: &str = "modules:changed";

pub trait IslandModule: Send + Sync {
    /// Stable identifier, also used as the key in `AppConfig::modules`.
    fn id(&self) -> &'static str;

    /// Name shown in the tray "Modules" menu.
    fn label(&self) -> &'static str;

    /// Starts background work (listeners, threads). Must not block. Must be idempotent.
    fn start(&self, app: &AppHandle) -> Result<(), String>;

    /// Releases runtime resources (also called when the app quits). Default: nothing.
    fn stop(&self) {}

    /// Undoes outside changes when the user turns the module off. Default: nothing.
    fn deactivate(&self, _app: &AppHandle) -> Result<(), String> {
        Ok(())
    }

    /// Settings shown in the settings window, stored under the module id. Default: none.
    fn settings_section(&self) -> Option<Section> {
        None
    }

    /// Called after the settings window saved a value of this module's section, so the
    /// module can apply it right away (refresh its view, its tray menu…). Default: nothing.
    fn settings_changed(&self, _app: &AppHandle) {}

    /// Optional settings submenu for the tray, built once at startup. Default: none.
    fn settings_menu(&self, _app: &AppHandle) -> tauri::Result<Option<Submenu<Wry>>> {
        Ok(None)
    }

    /// Handles a click on one of this module's tray items.
    /// Returns Ok(false) when the id is not one of ours. Default: never ours.
    fn on_menu(&self, _app: &AppHandle, _id: &str) -> Result<bool, String> {
        Ok(false)
    }
}

/// Every registered module, kept in Tauri state for the tray and for shutdown.
pub struct ModuleRegistry(Vec<Box<dyn IslandModule>>);

impl ModuleRegistry {
    pub fn new(modules: Vec<Box<dyn IslandModule>>) -> Self {
        Self(modules)
    }

    pub fn modules(&self) -> &[Box<dyn IslandModule>] {
        &self.0
    }

    pub fn find(&self, id: &str) -> Option<&dyn IslandModule> {
        self.0.iter().find(|m| m.id() == id).map(|m| m.as_ref())
    }

    pub fn stop_all(&self) {
        self.0.iter().for_each(|m| m.stop());
    }
}

/// Turns a module on or off at runtime and saves the choice.
/// Enabling is saved only if the module started. Disabling is always saved (the module is
/// stopped either way); a cleanup error is still returned so it can be reported.
pub fn set_enabled(app: &AppHandle, id: &str, enabled: bool) -> Result<(), String> {
    let registry = app.state::<ModuleRegistry>();
    let module = registry.find(id).ok_or_else(|| format!("unknown module '{id}'"))?;
    let result = if enabled {
        module.start(app)
    } else {
        module.stop();
        module.deactivate(app)
    };
    if result.is_ok() || !enabled {
        let next = settings::apply(app, |c| c.with_module(id, enabled));
        // The island shows a tab per enabled module: tell it right away.
        if let Err(e) = app.emit(MODULES_CHANGED_EVENT, &next.modules) {
            eprintln!("[modules] cannot notify the change: {e}");
        }
        // The settings window shows the tab switches from the modules, and the tray ticks them.
        super::preferences::publish_current(app);
    }
    super::tray::sync_modules(app);
    result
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
        fn label(&self) -> &'static str {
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
    fn registry_finds_modules_by_id() {
        let registry = ModuleRegistry::new(registry());
        assert_eq!(registry.find("system").map(|m| m.id()), Some("system"));
        assert!(registry.find("unknown").is_none());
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
