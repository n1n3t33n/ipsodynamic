//! User configuration, stored as JSON in the app config directory.
//! Every module is disabled until the user enables it.

use super::appearance::{self, Appearance};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fmt;
use std::fs;
use std::path::Path;

pub const CONFIG_FILE_NAME: &str = "config.json";
const DEFAULT_TOP_OFFSET_PX: i32 = 0;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct AppConfig {
    /// Index in the OS monitor list; falls back to the primary monitor when out of range.
    pub monitor_index: usize,
    /// Distance between the top of the screen and the window, in physical pixels.
    pub top_offset: i32,
    /// Hide the island while a full-screen app (game, video, presentation) runs.
    pub hide_on_fullscreen: bool,
    /// Module id → enabled. Missing ids count as disabled.
    pub modules: BTreeMap<String, bool>,
    /// Module id → that module's own settings; each module owns and validates its shape.
    pub module_settings: BTreeMap<String, serde_json::Value>,
    /// Material, accent and motion level of the island.
    #[serde(deserialize_with = "appearance::deserialize_lenient")]
    pub appearance: Appearance,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            monitor_index: 0,
            top_offset: DEFAULT_TOP_OFFSET_PX,
            hide_on_fullscreen: true,
            modules: BTreeMap::new(),
            module_settings: BTreeMap::new(),
            appearance: Appearance::default(),
        }
    }
}

impl AppConfig {
    pub fn is_module_enabled(&self, id: &str) -> bool {
        self.modules.get(id).copied().unwrap_or(false)
    }

    /// Returns a new config with the module switched on or off.
    pub fn with_module(&self, id: &str, enabled: bool) -> Self {
        let mut modules = self.modules.clone();
        modules.insert(id.to_owned(), enabled);
        Self { modules, ..self.clone() }
    }

    pub fn module_setting(&self, id: &str) -> Option<&serde_json::Value> {
        self.module_settings.get(id)
    }

    /// Returns a new config with the settings of one module replaced.
    pub fn with_module_setting(&self, id: &str, value: serde_json::Value) -> Self {
        let mut module_settings = self.module_settings.clone();
        module_settings.insert(id.to_owned(), value);
        Self { module_settings, ..self.clone() }
    }

    pub fn with_appearance(&self, appearance: Appearance) -> Self {
        Self { appearance, ..self.clone() }
    }

    /// Returns a new config targeting another monitor.
    pub fn with_monitor(&self, monitor_index: usize) -> Self {
        Self { monitor_index, ..self.clone() }
    }

    /// Returns a new config with full-screen hiding switched on or off.
    pub fn with_hide_on_fullscreen(&self, hide_on_fullscreen: bool) -> Self {
        Self { hide_on_fullscreen, ..self.clone() }
    }
}

#[derive(Debug)]
pub enum ConfigError {
    Io(std::io::Error),
    Parse(serde_json::Error),
}

impl fmt::Display for ConfigError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Io(e) => write!(f, "config file access failed: {e}"),
            Self::Parse(e) => write!(f, "config file is not valid JSON: {e}"),
        }
    }
}

impl std::error::Error for ConfigError {}

pub fn parse(json: &str) -> Result<AppConfig, ConfigError> {
    serde_json::from_str(json).map_err(ConfigError::Parse)
}

/// Loads the config; a missing file yields the defaults.
pub fn load(path: &Path) -> Result<AppConfig, ConfigError> {
    match fs::read_to_string(path) {
        Ok(text) => parse(&text),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(AppConfig::default()),
        Err(e) => Err(ConfigError::Io(e)),
    }
}

pub fn save(path: &Path, config: &AppConfig) -> Result<(), ConfigError> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(ConfigError::Io)?;
    }
    let text = serde_json::to_string_pretty(config).map_err(ConfigError::Parse)?;
    fs::write(path, text).map_err(ConfigError::Io)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_path(name: &str) -> std::path::PathBuf {
        std::env::temp_dir()
            .join(format!("ipsodynamic-test-{}-{name}", std::process::id()))
            .join(CONFIG_FILE_NAME)
    }

    #[test]
    fn modules_are_disabled_by_default() {
        let cfg = AppConfig::default();
        assert!(!cfg.is_module_enabled("media"));
    }

    #[test]
    fn stores_module_settings_without_touching_the_original() {
        let original = AppConfig::default();
        let value = serde_json::json!({ "detail": "title" });
        let updated = original.with_module_setting("notifications", value.clone());
        assert_eq!(updated.module_setting("notifications"), Some(&value));
        assert_eq!(original.module_setting("notifications"), None);
        let reloaded = parse(&serde_json::to_string(&updated).unwrap()).unwrap();
        assert_eq!(reloaded, updated, "module settings survive a save/load round trip");
        assert_eq!(parse("{}").unwrap().module_settings.len(), 0, "older files without the field still load");
    }

    #[test]
    fn a_broken_appearance_keeps_the_rest_of_the_config() {
        let config = parse(r#"{"monitorIndex":1,"appearance":{"material":"neon"}}"#).unwrap();
        assert_eq!(config.monitor_index, 1);
        assert_eq!(config.appearance, Appearance::default());
        let glass = parse(r#"{"appearance":{"material":"glass"}}"#).unwrap();
        assert_eq!(glass.appearance.material, appearance::Material::Glass);
    }

    #[test]
    fn with_module_returns_a_new_config() {
        let original = AppConfig::default();
        let updated = original.with_module("media", true);
        assert!(updated.is_module_enabled("media"));
        assert!(!original.is_module_enabled("media"), "original must be unchanged");
    }

    #[test]
    fn parse_fills_missing_fields_with_defaults() {
        let cfg = parse(r#"{ "topOffset": 12 }"#).expect("valid json");
        assert_eq!(cfg.top_offset, 12);
        assert_eq!(cfg.monitor_index, 0);
        assert!(cfg.hide_on_fullscreen);
        assert!(cfg.modules.is_empty());
    }

    #[test]
    fn monitor_and_fullscreen_updates_return_new_configs() {
        let original = AppConfig::default();
        let updated = original.with_monitor(2).with_hide_on_fullscreen(false);
        assert_eq!(updated.monitor_index, 2);
        assert!(!updated.hide_on_fullscreen);
        assert_eq!(original, AppConfig::default(), "original must be unchanged");
    }

    #[test]
    fn parse_rejects_invalid_json() {
        assert!(matches!(parse("{ nope"), Err(ConfigError::Parse(_))));
    }

    #[test]
    fn load_missing_file_returns_defaults() {
        let path = temp_path("missing");
        assert_eq!(load(&path).expect("defaults"), AppConfig::default());
    }

    #[test]
    fn save_then_load_round_trips() {
        let path = temp_path("roundtrip");
        let cfg = AppConfig::default().with_module("agents", true);
        save(&path, &cfg).expect("save");
        assert_eq!(load(&path).expect("load"), cfg);
        let _ = fs::remove_dir_all(path.parent().expect("parent"));
    }
}
