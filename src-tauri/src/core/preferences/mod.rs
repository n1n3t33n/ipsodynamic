//! Settings of the island and of the modules, described by a schema (see `schema`), stored per
//! section in `AppConfig::module_settings`, edited from the settings window.

pub mod catalog;
pub mod schema;
pub mod tab_modules;

use super::config::AppConfig;
use super::module::ModuleRegistry;
use super::settings;
use schema::Section;
use serde_json::{Map, Value};
use std::collections::BTreeMap;
use tauri::{AppHandle, Emitter, Manager};

pub const CHANGED_EVENT: &str = "settings:changed";

/// Section id → field key → effective value.
pub type Values = BTreeMap<String, Map<String, Value>>;

/// Island sections first, then one per module that has settings.
pub fn sections(app: &AppHandle) -> Vec<Section> {
    let legacy_monitor = app.try_state::<super::state::IslandState>().map_or(0, |s| s.config().monitor_index);
    let mut all = catalog::shell_sections(&screens(app), legacy_monitor);
    if let Some(registry) = app.try_state::<ModuleRegistry>() {
        all.extend(registry.modules().iter().filter_map(|m| m.settings_section()));
    }
    all
}

/// Screens in OS order; the primary one is found by its position and size.
fn screens(app: &AppHandle) -> Vec<catalog::Screen> {
    let primary = app.primary_monitor().ok().flatten().map(|m| (*m.position(), *m.size()));
    let monitors = app.available_monitors().unwrap_or_else(|e| {
        eprintln!("[settings] cannot list the screens: {e}");
        Vec::new()
    });
    monitors
        .iter()
        .map(|m| catalog::Screen {
            width: m.size().width,
            height: m.size().height,
            primary: primary == Some((*m.position(), *m.size())),
        })
        .collect()
}

/// Every field's value: the stored one when valid, else its default.
pub fn effective(sections: &[Section], config: &AppConfig) -> Values {
    sections
        .iter()
        .map(|section| {
            let stored = config.module_setting(&section.id).and_then(Value::as_object);
            let values = section
                .fields
                .iter()
                .map(|f| (f.key.clone(), f.effective(stored.and_then(|s| s.get(&f.key)))))
                .collect();
            let values = if section.id == tab_modules::TABS_SECTION { tab_modules::gated(&values, config) } else { values };
            (section.id.clone(), values)
        })
        .collect()
}

/// Returns a new config with one validated value; other keys of the section are kept.
pub fn with_value(config: &AppConfig, sections: &[Section], section_id: &str, key: &str, value: &Value) -> Result<AppConfig, String> {
    let section = sections.iter().find(|s| s.id == section_id).ok_or_else(|| format!("unknown settings section '{section_id}'"))?;
    let field = section.fields.iter().find(|f| f.key == key).ok_or_else(|| format!("unknown setting '{section_id}.{key}'"))?;
    let checked = field.validate(value)?;
    let mut stored = stored_object(config, section_id);
    stored.insert(key.to_owned(), checked);
    Ok(config.with_module_setting(section_id, Value::Object(stored)))
}

/// Returns a new config where the section's described fields are back to their defaults.
/// Keys the schema does not describe (e.g. a module's own lists) are kept.
pub fn without_values(config: &AppConfig, section: &Section) -> AppConfig {
    let mut stored = stored_object(config, &section.id);
    section.fields.iter().for_each(|f| {
        stored.remove(&f.key);
    });
    config.with_module_setting(&section.id, Value::Object(stored))
}

fn stored_object(config: &AppConfig, section_id: &str) -> Map<String, Value> {
    config.module_setting(section_id).and_then(Value::as_object).cloned().unwrap_or_default()
}

/// Validates, saves, and tells every window. Returns the new effective values.
pub fn set(app: &AppHandle, section_id: &str, key: &str, value: &Value) -> Result<Values, String> {
    let all = sections(app);
    let current = app.state::<super::state::IslandState>().config();
    let next = with_value(&current, &all, section_id, key, value)?;
    let saved = settings::apply(app, |_| next);
    if section_id != tab_modules::TABS_SECTION {
        return publish(app, &all, &saved);
    }
    // A tab switch turned on also starts the module behind the tab.
    let failures: Vec<String> = tab_modules::to_start(&current, key, value)
        .into_iter()
        .filter_map(|id| super::module::set_enabled(app, id, true).err().map(|e| format!("{id} : {e}")))
        .collect();
    let values = publish(app, &all, &app.state::<super::state::IslandState>().config())?;
    if failures.is_empty() { Ok(values) } else { Err(format!("module non démarré ({})", failures.join(", "))) }
}

/// Tells every window the current values (e.g. after a module was switched from the tray).
pub fn publish_current(app: &AppHandle) {
    let config = app.state::<super::state::IslandState>().config();
    if let Err(e) = publish(app, &sections(app), &config) {
        eprintln!("[settings] cannot notify the change: {e}");
    }
}

/// Puts one section (or all of them) back to the defaults.
pub fn reset(app: &AppHandle, section_id: Option<&str>) -> Result<Values, String> {
    let all = sections(app);
    let targets: Vec<&Section> = all.iter().filter(|s| section_id.is_none_or(|id| s.id == id)).collect();
    if targets.is_empty() {
        return Err(format!("unknown settings section '{}'", section_id.unwrap_or_default()));
    }
    let saved = settings::apply(app, |c| targets.iter().fold(c.clone(), |acc, s| without_values(&acc, s)));
    publish(app, &all, &saved)
}

fn publish(app: &AppHandle, sections: &[Section], config: &AppConfig) -> Result<Values, String> {
    let values = effective(sections, config);
    app.emit(CHANGED_EVENT, &values).map_err(|e| e.to_string())?;
    Ok(values)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn shell() -> Vec<Section> {
        catalog::shell_sections(&[], 0)
    }

    #[test]
    fn defaults_fill_every_field() {
        let values = effective(&shell(), &AppConfig::default());
        assert_eq!(values["appearance"]["material"], json!("graphite"));
        assert_eq!(values["island"]["idleWidth"], json!(196));
        assert_eq!(values["motion"]["level"], json!("full"));
    }

    #[test]
    fn setting_a_value_validates_and_keeps_other_keys() {
        let base = AppConfig::default().with_module_setting("appearance", json!({ "accent": "mint", "extra": [1] }));
        let next = with_value(&base, &shell(), "appearance", "material", &json!("glass")).unwrap();
        let stored = next.module_setting("appearance").unwrap();
        assert_eq!(stored["material"], json!("glass"));
        assert_eq!(stored["accent"], json!("mint"));
        assert_eq!(stored["extra"], json!([1]));
        assert_eq!(base.module_setting("appearance").unwrap().get("material"), None, "the original is untouched");
    }

    #[test]
    fn rejects_unknown_targets_and_bad_values() {
        let config = AppConfig::default();
        assert!(with_value(&config, &shell(), "nope", "material", &json!("glass")).is_err());
        assert!(with_value(&config, &shell(), "appearance", "nope", &json!("glass")).is_err());
        assert!(with_value(&config, &shell(), "appearance", "material", &json!("plasma")).is_err());
    }

    #[test]
    fn a_corrupt_stored_value_reads_as_the_default() {
        let config = AppConfig::default().with_module_setting("island", json!({ "idleWidth": "wide", "pillHeight": 30 }));
        let values = effective(&shell(), &config);
        assert_eq!(values["island"]["idleWidth"], json!(196));
        assert_eq!(values["island"]["pillHeight"], json!(30));
    }

    #[test]
    fn reset_removes_only_described_keys() {
        let sections = shell();
        let appearance = sections.iter().find(|s| s.id == "appearance").unwrap();
        let config = AppConfig::default().with_module_setting("appearance", json!({ "material": "ink", "extra": true }));
        let reset = without_values(&config, appearance);
        assert_eq!(reset.module_setting("appearance").unwrap(), &json!({ "extra": true }));
    }
}
