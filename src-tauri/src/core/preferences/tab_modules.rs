//! "Onglets affichés" and the modules behind them, as one choice: a tab's switch is on only
//! while its module runs, and turning the switch on starts the module. The island's frontend
//! mirrors the tab → module map in `src/shell/tabs.ts` (`TAB_MODULES`).

use crate::core::config::AppConfig;
use serde_json::{Map, Value};

pub const TABS_SECTION: &str = "tabs";

/// Switch of the "tabs" section → the modules that fill that tab (all are started).
pub const TAB_TOGGLES: &[(&str, &[&str])] = &[
    ("showSystem", &["system"]),
    ("showDrop", &["shelf", "clipboard"]),
    ("showTimers", &["timers"]),
    ("showNotes", &["notes"]),
    ("showApps", &["shortcuts"]),
    ("showAssistants", &["assistants"]),
    ("showAgents", &["agents"]),
    ("showInbox", &["notifications"]),
];

pub fn modules_of(key: &str) -> Option<&'static [&'static str]> {
    TAB_TOGGLES.iter().find(|(k, _)| *k == key).map(|(_, m)| *m)
}

fn any_enabled(config: &AppConfig, modules: &[&str]) -> bool {
    modules.iter().any(|m| config.is_module_enabled(m))
}

/// The tab switches as the settings window shows them: on only if the tab can appear.
pub fn gated(values: &Map<String, Value>, config: &AppConfig) -> Map<String, Value> {
    values
        .iter()
        .map(|(key, value)| {
            let shown = match modules_of(key) {
                Some(modules) => Value::Bool(value.as_bool() == Some(true) && any_enabled(config, modules)),
                None => value.clone(),
            };
            (key.clone(), shown)
        })
        .collect()
}

/// Modules to start when the user turns a tab switch on (empty when one already runs).
pub fn to_start(config: &AppConfig, key: &str, value: &Value) -> Vec<&'static str> {
    match modules_of(key) {
        Some(modules) if value.as_bool() == Some(true) && !any_enabled(config, modules) => modules.to_vec(),
        _ => Vec::new(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn config(enabled: &[&str]) -> AppConfig {
        enabled.iter().fold(AppConfig::default(), |c, id| c.with_module(id, true))
    }

    fn values(pairs: Value) -> Map<String, Value> {
        pairs.as_object().unwrap().clone()
    }

    #[test]
    fn a_tab_switch_is_off_while_its_module_is_off() {
        let shown = gated(&values(json!({ "showTimers": true, "showSystem": true, "enabled": true })), &config(&["system"]));
        assert_eq!(shown["showTimers"], json!(false));
        assert_eq!(shown["showSystem"], json!(true));
        assert_eq!(shown["enabled"], json!(true), "other settings are untouched");
    }

    #[test]
    fn a_hidden_tab_stays_off_even_with_its_module() {
        let shown = gated(&values(json!({ "showNotes": false })), &config(&["notes"]));
        assert_eq!(shown["showNotes"], json!(false));
    }

    #[test]
    fn turning_a_tab_on_starts_its_modules_once() {
        assert_eq!(to_start(&config(&[]), "showDrop", &json!(true)), vec!["shelf", "clipboard"]);
        assert!(to_start(&config(&["clipboard"]), "showDrop", &json!(true)).is_empty());
        assert!(to_start(&config(&[]), "showDrop", &json!(false)).is_empty());
        assert!(to_start(&config(&[]), "wheelSwitch", &json!(true)).is_empty());
    }
}
