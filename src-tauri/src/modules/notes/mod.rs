//! Quick note: one short text kept in the island's "Note" tab and saved with the settings,
//! so it is still there after a restart. Nothing leaves the machine.

use crate::core::module::IslandModule;
use crate::core::preferences::schema::build::{choice, field};
use crate::core::preferences::schema::{FieldKind, Section};
use crate::core::settings;
use crate::core::state::IslandState;
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, Manager};

pub const MODULE_ID: &str = "notes";
pub const TEXT_KEY: &str = "text";
pub const CHANGED_EVENT: &str = "notes:changed";
/// A quick note, not a document: enough for a list or a few paragraphs.
pub const MAX_NOTE_CHARS: usize = 4000;

/// The text as saved: no NUL characters, at most `MAX_NOTE_CHARS` characters.
pub fn sanitized(text: &str) -> String {
    text.chars().filter(|&c| c != '\0').take(MAX_NOTE_CHARS).collect()
}

/// The saved note in the module's settings object (empty when there is none).
pub fn note_of(stored: Option<&Value>) -> String {
    stored.and_then(|v| v.get(TEXT_KEY)).and_then(Value::as_str).map(sanitized).unwrap_or_default()
}

/// The module's settings object with the note replaced and the other keys kept.
pub fn with_note(stored: Option<&Value>, text: &str) -> Value {
    let mut object = stored.and_then(Value::as_object).cloned().unwrap_or_default();
    object.insert(TEXT_KEY.to_owned(), Value::String(sanitized(text)));
    Value::Object(object)
}

fn enabled(app: &AppHandle) -> Result<(), String> {
    if app.state::<IslandState>().config().is_module_enabled(MODULE_ID) { Ok(()) } else { Err("the note module is off".to_owned()) }
}

pub fn read(app: &AppHandle) -> String {
    if enabled(app).is_err() {
        return String::new();
    }
    note_of(app.state::<IslandState>().config().module_setting(MODULE_ID))
}

/// Saves the note and returns it as saved (trimmed to the limit).
pub fn write(app: &AppHandle, text: &str) -> Result<String, String> {
    enabled(app)?;
    let saved = settings::apply(app, |c| c.with_module_setting(MODULE_ID, with_note(c.module_setting(MODULE_ID), text)));
    let note = note_of(saved.module_setting(MODULE_ID));
    if let Err(e) = app.emit(CHANGED_EVENT, &note) {
        eprintln!("[notes] cannot notify the UI: {e}");
    }
    Ok(note)
}

#[derive(Default)]
pub struct NotesModule;

impl IslandModule for NotesModule {
    fn id(&self) -> &'static str {
        MODULE_ID
    }

    fn label(&self) -> &'static str {
        "Note rapide"
    }

    fn start(&self, _app: &AppHandle) -> Result<(), String> {
        Ok(())
    }

    fn settings_section(&self) -> Option<Section> {
        Some(Section {
            id: MODULE_ID.into(),
            label: "Note rapide".into(),
            icon: "sticky-note".into(),
            fields: vec![
                field("Texte", "fontSize", "Taille du texte", choice(&[("small", "Petite"), ("normal", "Normale"), ("large", "Grande")]), json!("normal")),
                field("Texte", "monospace", "Police à chasse fixe", FieldKind::Toggle, json!(false))
                    .help("Pratique pour des listes alignées ou du code."),
            ],
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn notes_are_cleaned_and_capped() {
        assert_eq!(sanitized("a\0b"), "ab");
        assert_eq!(sanitized(&"é".repeat(MAX_NOTE_CHARS + 10)).chars().count(), MAX_NOTE_CHARS);
    }

    #[test]
    fn the_note_is_saved_next_to_the_options() {
        let stored = json!({ "fontSize": "large", "text": "old" });
        let next = with_note(Some(&stored), "courses : pain\nlait");
        assert_eq!(next["fontSize"], json!("large"));
        assert_eq!(note_of(Some(&next)), "courses : pain\nlait");
        assert_eq!(note_of(None), "");
        assert_eq!(note_of(Some(&json!({ "text": 42 }))), "");
        assert_eq!(note_of(Some(&with_note(Some(&json!("garbage")), "x"))), "x");
    }

    #[test]
    fn describes_its_options() {
        let section = NotesModule.settings_section().unwrap();
        assert_eq!(section.id, MODULE_ID);
        assert!(section.fields.iter().all(|f| f.key != TEXT_KEY), "the text is not a setting of the window");
    }
}
