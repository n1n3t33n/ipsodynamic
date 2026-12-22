//! Look of the island: material, accent colour and motion level. Stored in the config,
//! chosen from the tray "Apparence" submenu, applied by the UI (see DESIGN.md).

use super::settings;
use serde::{Deserialize, Deserializer, Serialize};
use tauri::menu::{CheckMenuItem, CheckMenuItemBuilder, Submenu, SubmenuBuilder};
use tauri::{AppHandle, Emitter, Wry};

pub const CHANGED_EVENT: &str = "appearance:changed";
const MENU_PREFIX: &str = "appearance:";

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Material {
    #[default]
    Graphite,
    Ink,
    Porcelain,
    Glass,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Accent {
    #[default]
    Azure,
    Mint,
    Amber,
    Coral,
    Lilac,
    /// Dominant colour of the current artwork (falls back to azure).
    Artwork,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum MotionLevel {
    #[default]
    Full,
    Reduced,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Appearance {
    pub material: Material,
    pub accent: Accent,
    pub motion: MotionLevel,
}

/// Reads the stored appearance; an unknown or broken value means the defaults, so a bad
/// entry never prevents the rest of the config from loading.
pub fn deserialize_lenient<'de, D: Deserializer<'de>>(deserializer: D) -> Result<Appearance, D::Error> {
    let value = serde_json::Value::deserialize(deserializer)?;
    Ok(serde_json::from_value(value).unwrap_or_default())
}

/// One menu entry: a value of one of the three settings.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Choice {
    Material(Material),
    Accent(Accent),
    Motion(MotionLevel),
}

const CHOICES: [(Choice, &str, &str); 12] = [
    (Choice::Material(Material::Graphite), "material:graphite", "Graphite"),
    (Choice::Material(Material::Ink), "material:ink", "Encre (noir OLED)"),
    (Choice::Material(Material::Porcelain), "material:porcelain", "Porcelaine (clair)"),
    (Choice::Material(Material::Glass), "material:glass", "Verre (liquid glass)"),
    (Choice::Accent(Accent::Azure), "accent:azure", "Azur"),
    (Choice::Accent(Accent::Mint), "accent:mint", "Menthe"),
    (Choice::Accent(Accent::Amber), "accent:amber", "Ambre"),
    (Choice::Accent(Accent::Coral), "accent:coral", "Corail"),
    (Choice::Accent(Accent::Lilac), "accent:lilac", "Lilas"),
    (Choice::Accent(Accent::Artwork), "accent:artwork", "Couleur de la pochette"),
    (Choice::Motion(MotionLevel::Full), "motion:full", "Animations complètes"),
    (Choice::Motion(MotionLevel::Reduced), "motion:reduced", "Animations réduites"),
];

impl Appearance {
    pub fn with_choice(&self, choice: Choice) -> Self {
        match choice {
            Choice::Material(material) => Self { material, ..*self },
            Choice::Accent(accent) => Self { accent, ..*self },
            Choice::Motion(motion) => Self { motion, ..*self },
        }
    }

    pub fn is_selected(&self, choice: Choice) -> bool {
        self.with_choice(choice) == *self
    }
}

/// Parses one of our menu ids (`appearance:material:glass`); None for other ids.
pub fn parse_menu_id(id: &str) -> Option<Choice> {
    let key = id.strip_prefix(MENU_PREFIX)?;
    CHOICES.iter().find(|(_, k, _)| *k == key).map(|(choice, _, _)| *choice)
}

/// The tray submenu, with its check items kept in sync with the saved appearance.
pub struct AppearanceMenu(Vec<(Choice, CheckMenuItem<Wry>)>);

impl AppearanceMenu {
    pub fn build(app: &AppHandle, current: &Appearance) -> tauri::Result<(Submenu<Wry>, AppearanceMenu)> {
        let items = CHOICES
            .iter()
            .map(|(choice, key, label)| {
                let item = CheckMenuItemBuilder::with_id(format!("{MENU_PREFIX}{key}"), *label)
                    .checked(current.is_selected(*choice))
                    .build(app)?;
                Ok((*choice, item))
            })
            .collect::<tauri::Result<Vec<_>>>()?;
        let group = |pick: fn(&Choice) -> bool| items.iter().filter(move |(c, _)| pick(c)).map(|(_, item)| item);
        let mut submenu = SubmenuBuilder::new(app, "Apparence");
        for item in group(|c| matches!(c, Choice::Material(_))) {
            submenu = submenu.item(item);
        }
        submenu = submenu.separator();
        for item in group(|c| matches!(c, Choice::Accent(_))) {
            submenu = submenu.item(item);
        }
        submenu = submenu.separator();
        for item in group(|c| matches!(c, Choice::Motion(_))) {
            submenu = submenu.item(item);
        }
        Ok((submenu.build()?, AppearanceMenu(items)))
    }

    /// Applies a menu choice: saves it, tells the UI, and refreshes the check marks.
    pub fn select(&self, app: &AppHandle, choice: Choice) -> Result<(), String> {
        let next = settings::apply(app, |c| c.with_appearance(c.appearance.with_choice(choice)));
        app.emit(CHANGED_EVENT, next.appearance).map_err(|e| e.to_string())?;
        self.0.iter().try_for_each(|(c, item)| item.set_checked(next.appearance.is_selected(*c))).map_err(|e| e.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn defaults_to_graphite_azure_and_full_motion() {
        let look = Appearance::default();
        assert_eq!((look.material, look.accent, look.motion), (Material::Graphite, Accent::Azure, MotionLevel::Full));
        assert_eq!(serde_json::to_string(&look).unwrap(), r#"{"material":"graphite","accent":"azure","motion":"full"}"#);
    }

    #[test]
    fn changes_one_setting_at_a_time() {
        let glass = Appearance::default().with_choice(Choice::Material(Material::Glass));
        assert_eq!(glass.material, Material::Glass);
        assert_eq!(glass.accent, Accent::Azure);
        assert!(glass.is_selected(Choice::Material(Material::Glass)));
        assert!(!glass.is_selected(Choice::Material(Material::Ink)));
        assert!(glass.is_selected(Choice::Motion(MotionLevel::Full)));
    }

    #[test]
    fn parses_only_our_menu_ids() {
        assert_eq!(parse_menu_id("appearance:material:glass"), Some(Choice::Material(Material::Glass)));
        assert_eq!(parse_menu_id("appearance:accent:artwork"), Some(Choice::Accent(Accent::Artwork)));
        assert_eq!(parse_menu_id("appearance:motion:reduced"), Some(Choice::Motion(MotionLevel::Reduced)));
        assert_eq!(parse_menu_id("appearance:material:neon"), None);
        assert_eq!(parse_menu_id("module:media"), None);
    }

    #[test]
    fn unknown_values_fall_back_to_defaults() {
        let look: Appearance = serde_json::from_str(r#"{"material":"glass"}"#).unwrap();
        assert_eq!(look.material, Material::Glass);
        assert_eq!(look.accent, Accent::Azure);
        assert!(serde_json::from_str::<Appearance>(r#"{"material":"neon"}"#).is_err());
    }
}
