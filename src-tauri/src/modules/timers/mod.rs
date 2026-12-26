//! Timers: countdowns, a Pomodoro cycle and a stopwatch in the "Minuteurs" tab.
//! The counting itself runs in the island's page (it never leaves the machine and needs no
//! Windows call); this module only switches the feature on or off and describes its options.

use crate::core::module::IslandModule;
use crate::core::preferences::schema::build::{field, range};
use crate::core::preferences::schema::{FieldKind, Section};
use serde_json::json;
use tauri::AppHandle;

pub const MODULE_ID: &str = "timers";

#[derive(Default)]
pub struct TimersModule;

impl IslandModule for TimersModule {
    fn id(&self) -> &'static str {
        MODULE_ID
    }

    fn label(&self) -> &'static str {
        "Minuteurs"
    }

    fn start(&self, _app: &AppHandle) -> Result<(), String> {
        Ok(())
    }

    fn settings_section(&self) -> Option<Section> {
        let on = || json!(true);
        Some(Section {
            id: MODULE_ID.into(),
            label: "Minuteurs".into(),
            icon: "timer".into(),
            fields: vec![
                field("Pomodoro", "workMinutes", "Durée de travail", range(5.0, 90.0, 5.0, "min"), json!(25)),
                field("Pomodoro", "breakMinutes", "Durée de pause", range(1.0, 30.0, 1.0, "min"), json!(5)),
                field("Pomodoro", "autoBreak", "Enchaîner la pause", FieldKind::Toggle, json!(true))
                    .help("À la fin du temps de travail, la pause démarre toute seule."),
                field("Minuteur", "customMinutes", "Durée proposée", range(1.0, 180.0, 1.0, "min"), json!(10))
                    .help("Valeur de départ du réglage « + / - » de l'onglet."),
                field("Fin", "chime", "Carillon", FieldKind::Toggle, json!(true)),
                field("Fin", "chimeVolume", "Volume du carillon", range(5.0, 100.0, 5.0, "%"), json!(60)).when("chime", on()),
                field("Fin", "alertSeconds", "Alerte sur l'île fermée", range(3.0, 60.0, 1.0, "s"), json!(12))
                    .help("Durée pendant laquelle l'île fermée signale un minuteur terminé."),
            ],
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn describes_its_options() {
        let section = TimersModule.settings_section().unwrap();
        assert_eq!(section.id, MODULE_ID);
        let keys: Vec<&str> = section.fields.iter().map(|f| f.key.as_str()).collect();
        assert!(keys.contains(&"workMinutes") && keys.contains(&"chime") && keys.contains(&"alertSeconds"));
    }
}
