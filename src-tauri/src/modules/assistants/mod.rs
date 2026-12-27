//! Web assistants in drawers: the "Assistants" tab lists sites the user chose; each opens in
//! its own window beside the island, kept (hidden) between uses so a conversation stays open.
//! The drawers load remote pages with no access to the island's commands: no capability
//! names them (capabilities/default.json lists only the island and settings windows).

pub mod model;

use crate::core::dock::DockSettings;
use crate::core::island_window;
use crate::core::module::IslandModule;
use crate::core::preferences::schema::build::{field, range, text};
use crate::core::preferences::schema::{FieldKind, Section, TextSyntax};
use crate::core::state::IslandState;
use model::{drawer_position, parse_list, Assistant};
use serde_json::{json, Value};
use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize, Url, WebviewUrl, WebviewWindowBuilder};

pub const MODULE_ID: &str = "assistants";
const MAX_LIST_CHARS: usize = 3000;
const DEFAULT_LIST: &str = "Claude | https://claude.ai\nChatGPT | https://chatgpt.com\nGemini | https://gemini.google.com\nMistral | https://chat.mistral.ai\nPerplexity | https://www.perplexity.ai";
const DEFAULT_WIDTH: f64 = 440.0;
const DEFAULT_HEIGHT: f64 = 620.0;
/// Space between the screen edge side of the island window and a drawer (logical px):
/// past the closed pill, so the pill stays visible and clickable.
const DRAWER_INSET: f64 = 56.0;

fn setting<'a>(app: &'a AppHandle) -> Option<Value> {
    app.state::<IslandState>().config().module_setting(MODULE_ID).cloned()
}

fn number(stored: Option<&Value>, key: &str, default: f64, bounds: (f64, f64)) -> f64 {
    stored.and_then(|s| s.get(key)).and_then(Value::as_f64).filter(|v| v.is_finite()).map_or(default, |v| v.clamp(bounds.0, bounds.1))
}

/// The assistants to show (none while the module is off).
pub fn list(app: &AppHandle) -> Vec<Assistant> {
    if !app.state::<IslandState>().config().is_module_enabled(MODULE_ID) {
        return Vec::new();
    }
    let stored = setting(app);
    parse_list(stored.as_ref().and_then(|s| s.get("list")).and_then(Value::as_str).unwrap_or(DEFAULT_LIST))
}

/// Shows the drawer of a listed site, or hides it if it is already in front. Only sites of the
/// list open: the island cannot be asked to load any other address.
pub fn toggle(app: &AppHandle, label: &str) -> Result<(), String> {
    let assistant = list(app).into_iter().find(|a| a.label == label).ok_or("this assistant is not in the list")?;
    if let Some(drawer) = app.get_webview_window(&assistant.label) {
        let in_front = drawer.is_visible().unwrap_or(false) && drawer.is_focused().unwrap_or(false);
        return if in_front {
            drawer.hide().map_err(|e| e.to_string())
        } else {
            drawer.show().and_then(|()| drawer.set_focus()).map_err(|e| e.to_string())
        };
    }
    open(app, &assistant)
}

/// Builds the drawer beside the island, sized from the settings.
fn open(app: &AppHandle, assistant: &Assistant) -> Result<(), String> {
    let url: Url = assistant.url.parse().map_err(|e| format!("bad address: {e}"))?;
    let stored = setting(app);
    let width = number(stored.as_ref(), "drawerWidth", DEFAULT_WIDTH, (360.0, 720.0));
    let height = number(stored.as_ref(), "drawerHeight", DEFAULT_HEIGHT, (400.0, 900.0));
    let on_top = stored.as_ref().and_then(|s| s.get("alwaysOnTop")).and_then(Value::as_bool).unwrap_or(true);
    let drawer = WebviewWindowBuilder::new(app, &assistant.label, WebviewUrl::External(url))
        .title(format!("{} — ipsodynamic", assistant.name))
        .inner_size(width, height)
        .always_on_top(on_top)
        .visible(false)
        .build()
        .map_err(|e| e.to_string())?;
    if let Ok(island) = island_window::window(app) {
        let scale = island.scale_factor().unwrap_or(1.0);
        let at = island.outer_position().map_err(|e| e.to_string())?;
        let size: PhysicalSize<u32> = island.outer_size().map_err(|e| e.to_string())?;
        let edge = DockSettings::from_config(&app.state::<IslandState>().config()).edge;
        let drawer_size = ((width * scale).round() as i32, (height * scale).round() as i32);
        let bounds = (at.x, at.y, size.width as i32, size.height as i32);
        let (x, y) = drawer_position(bounds, drawer_size, edge, (DRAWER_INSET * scale).round() as i32);
        drawer.set_position(PhysicalPosition::new(x, y)).map_err(|e| e.to_string())?;
    }
    drawer.show().and_then(|()| drawer.set_focus()).map_err(|e| e.to_string())
}

#[derive(Default)]
pub struct AssistantsModule;

impl IslandModule for AssistantsModule {
    fn id(&self) -> &'static str {
        MODULE_ID
    }

    fn label(&self) -> &'static str {
        "Assistants"
    }

    fn start(&self, _app: &AppHandle) -> Result<(), String> {
        Ok(())
    }

    /// Turning the tab off closes the drawers it opened.
    fn deactivate(&self, app: &AppHandle) -> Result<(), String> {
        app.webview_windows().into_iter().filter(|(label, _)| label.starts_with("assistant-")).for_each(|(_, w)| {
            if let Err(e) = w.close() {
                eprintln!("[assistants] cannot close a drawer: {e}");
            }
        });
        Ok(())
    }

    fn settings_section(&self) -> Option<Section> {
        Some(Section {
            id: MODULE_ID.into(),
            label: "Assistants".into(),
            icon: "messages-square".into(),
            fields: vec![
                field("Liste", "list", "Assistants", text(MAX_LIST_CHARS, TextSyntax::Plain), json!(DEFAULT_LIST)).help(
                    "Une ligne par assistant : Nom | https://adresse. Seules les adresses https sont ouvertes, 12 au maximum. Chaque site s'ouvre dans son propre tiroir, sans accès à l'île ni à vos fichiers ; votre connexion au site reste enregistrée.",
                ),
                field("Tiroir", "drawerWidth", "Largeur", range(360.0, 720.0, 10.0, "px"), json!(440)),
                field("Tiroir", "drawerHeight", "Hauteur", range(400.0, 900.0, 10.0, "px"), json!(620)),
                field("Tiroir", "alwaysOnTop", "Toujours au premier plan", FieldKind::Toggle, json!(true))
                    .help("Recliquer sur l'assistant dans l'île cache son tiroir ; la conversation reste ouverte."),
            ],
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_default_list_is_valid() {
        assert_eq!(parse_list(DEFAULT_LIST).len(), DEFAULT_LIST.lines().count());
        assert!(DEFAULT_LIST.chars().count() <= MAX_LIST_CHARS);
    }

    #[test]
    fn sizes_are_bounded() {
        assert_eq!(number(Some(&json!({ "drawerWidth": 9000 })), "drawerWidth", 440.0, (360.0, 720.0)), 720.0);
        assert_eq!(number(Some(&json!({ "drawerWidth": "x" })), "drawerWidth", 440.0, (360.0, 720.0)), 440.0);
        assert_eq!(number(None, "drawerWidth", 440.0, (360.0, 720.0)), 440.0);
    }
}
