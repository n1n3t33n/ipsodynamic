//! The "Notifications" tray submenu: how much to show, and which apps to follow.
//! Apps appear in the list as soon as they have sent a notification.

use super::model::{Detail, NotificationSettings};
use std::collections::BTreeMap;
use tauri::menu::{CheckMenuItem, CheckMenuItemBuilder, MenuItem, MenuItemBuilder, Submenu, SubmenuBuilder};
use tauri::{AppHandle, Wry};

const DETAIL_PREFIX: &str = "notif:detail:";
const APP_PREFIX: &str = "notif:app:";
const DETAILS: [(Detail, &str, &str); 3] = [
    (Detail::Full, "full", "Afficher : app, titre et début du texte"),
    (Detail::Title, "title", "Afficher : app et titre"),
    (Detail::AppOnly, "app-only", "Afficher : nom de l'app seulement"),
];

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MenuAction {
    Detail(Detail),
    /// Index in the app list (ids never contain app identifiers).
    ToggleApp(usize),
}

/// Parses one of our menu ids; None for ids that belong to someone else.
pub fn parse(id: &str) -> Option<MenuAction> {
    if let Some(name) = id.strip_prefix(DETAIL_PREFIX) {
        return DETAILS.iter().find(|(_, key, _)| *key == name).map(|(detail, _, _)| MenuAction::Detail(*detail));
    }
    id.strip_prefix(APP_PREFIX)?.parse().ok().map(MenuAction::ToggleApp)
}

pub struct NotificationMenu {
    details: Vec<(Detail, CheckMenuItem<Wry>)>,
    apps_menu: Submenu<Wry>,
    placeholder: Option<MenuItem<Wry>>,
    apps: Vec<(String, String, CheckMenuItem<Wry>)>,
}

impl NotificationMenu {
    /// Builds the submenu with the apps already known (followed ones included).
    pub fn build(
        app: &AppHandle,
        settings: &NotificationSettings,
        known: &BTreeMap<String, String>,
    ) -> tauri::Result<(Submenu<Wry>, NotificationMenu)> {
        let details = DETAILS
            .iter()
            .map(|(detail, key, label)| {
                let item = CheckMenuItemBuilder::with_id(format!("{DETAIL_PREFIX}{key}"), *label)
                    .checked(*detail == settings.detail)
                    .build(app)?;
                Ok((*detail, item))
            })
            .collect::<tauri::Result<Vec<_>>>()?;
        let placeholder = MenuItemBuilder::new("Aucune application vue pour l'instant").enabled(false).build(app)?;
        let apps_menu = SubmenuBuilder::new(app, "Applications suivies").item(&placeholder).build()?;
        let mut submenu = SubmenuBuilder::new(app, "Notifications");
        for (_, item) in &details {
            submenu = submenu.item(item);
        }
        let submenu = submenu.separator().item(&apps_menu).build()?;
        let mut menu = NotificationMenu { details, apps_menu, placeholder: Some(placeholder), apps: Vec::new() };
        menu.add_apps(app, known, settings)?;
        Ok((submenu, menu))
    }

    pub fn show_detail(&self, detail: Detail) -> tauri::Result<()> {
        self.details.iter().try_for_each(|(d, item)| item.set_checked(*d == detail))
    }

    /// Appends the apps not listed yet.
    pub fn add_apps(
        &mut self,
        app: &AppHandle,
        known: &BTreeMap<String, String>,
        settings: &NotificationSettings,
    ) -> tauri::Result<()> {
        for (key, name) in known {
            if self.apps.iter().any(|(k, _, _)| k == key) {
                continue;
            }
            if let Some(placeholder) = self.placeholder.take() {
                self.apps_menu.remove(&placeholder)?;
            }
            let id = format!("{APP_PREFIX}{}", self.apps.len());
            let item = CheckMenuItemBuilder::with_id(id, name).checked(settings.follows(key)).build(app)?;
            self.apps_menu.append(&item)?;
            self.apps.push((key.clone(), name.clone(), item));
        }
        Ok(())
    }

    pub fn app_at(&self, index: usize) -> Option<(String, String)> {
        self.apps.get(index).map(|(key, name, _)| (key.clone(), name.clone()))
    }

    pub fn sync_apps(&self, settings: &NotificationSettings) -> tauri::Result<()> {
        self.apps.iter().try_for_each(|(key, _, item)| item.set_checked(settings.follows(key)))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_only_our_ids() {
        assert_eq!(parse("notif:detail:full"), Some(MenuAction::Detail(Detail::Full)));
        assert_eq!(parse("notif:detail:app-only"), Some(MenuAction::Detail(Detail::AppOnly)));
        assert_eq!(parse("notif:app:3"), Some(MenuAction::ToggleApp(3)));
        assert_eq!(parse("notif:detail:everything"), None);
        assert_eq!(parse("notif:app:x"), None);
        assert_eq!(parse("module:notifications"), None);
    }
}
