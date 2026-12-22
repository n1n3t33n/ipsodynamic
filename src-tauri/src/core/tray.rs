//! Notification-area icon: show/hide, monitor choice, full-screen hiding, autostart,
//! modules on/off, settings submenus contributed by modules, quit.

use super::appearance::{self, AppearanceMenu};
use super::module::{self, ModuleRegistry};
use super::state::IslandState;
use super::{island_window, settings, visibility};
use tauri::menu::{CheckMenuItem, CheckMenuItemBuilder, MenuBuilder, MenuItemBuilder, Submenu, SubmenuBuilder};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Manager, Wry};
use tauri_plugin_autostart::ManagerExt;

const TRAY_ID: &str = "ipsodynamic";
const ID_SHOW: &str = "show";
const ID_HIDE_FULLSCREEN: &str = "hide-fullscreen";
const ID_AUTOSTART: &str = "autostart";
const ID_QUIT: &str = "quit";
const MONITOR_PREFIX: &str = "monitor:";
const MODULE_PREFIX: &str = "module:";

/// Check items whose state the menu handler keeps in sync.
struct TrayItems {
    show: CheckMenuItem<Wry>,
    hide_fullscreen: CheckMenuItem<Wry>,
    autostart: CheckMenuItem<Wry>,
    monitors: Vec<CheckMenuItem<Wry>>,
    modules: Vec<(&'static str, CheckMenuItem<Wry>)>,
    appearance: AppearanceMenu,
}

/// Parses a monitor menu id such as `monitor:1`.
pub fn monitor_index_from_id(id: &str) -> Option<usize> {
    id.strip_prefix(MONITOR_PREFIX)?.parse().ok()
}

/// Parses a module menu id such as `module:agents`.
pub fn module_id_from_menu_id(id: &str) -> Option<&str> {
    id.strip_prefix(MODULE_PREFIX).filter(|m| !m.is_empty())
}

fn module_items(app: &AppHandle) -> tauri::Result<Vec<(&'static str, CheckMenuItem<Wry>)>> {
    let config = app.state::<IslandState>().config();
    app.state::<ModuleRegistry>()
        .modules()
        .iter()
        .map(|m| {
            let item = check(app, &format!("{MODULE_PREFIX}{}", m.id()), m.label(), config.is_module_enabled(m.id()))?;
            Ok((m.id(), item))
        })
        .collect()
}

/// Settings submenus contributed by modules (e.g. "Notifications").
fn module_settings_menus(app: &AppHandle) -> tauri::Result<Vec<Submenu<Wry>>> {
    let mut menus = Vec::new();
    for module in app.state::<ModuleRegistry>().modules() {
        if let Some(submenu) = module.settings_menu(app)? {
            menus.push(submenu);
        }
    }
    Ok(menus)
}

/// Lets each module claim a click on its own tray items.
fn dispatch_to_modules(app: &AppHandle, id: &str) -> Result<bool, String> {
    for module in app.state::<ModuleRegistry>().modules() {
        if module.on_menu(app, id)? {
            return Ok(true);
        }
    }
    Ok(false)
}

fn check(app: &AppHandle, id: &str, text: &str, checked: bool) -> tauri::Result<CheckMenuItem<Wry>> {
    CheckMenuItemBuilder::with_id(id, text).checked(checked).build(app)
}

fn monitor_items(app: &AppHandle, selected: usize) -> tauri::Result<Vec<CheckMenuItem<Wry>>> {
    app.available_monitors()?
        .iter()
        .enumerate()
        .map(|(i, m)| {
            let size = m.size();
            let label = format!("Écran {} ({}×{})", i + 1, size.width, size.height);
            check(app, &format!("{MONITOR_PREFIX}{i}"), &label, i == selected)
        })
        .collect()
}

pub fn install(app: &AppHandle) -> tauri::Result<()> {
    let state = app.state::<IslandState>();
    let config = state.config();
    let (appearance_menu, appearance) = AppearanceMenu::build(app, &config.appearance)?;
    let items = TrayItems {
        show: check(app, ID_SHOW, "Afficher l'île", !state.is_user_hidden())?,
        hide_fullscreen: check(app, ID_HIDE_FULLSCREEN, "Masquer en plein écran", config.hide_on_fullscreen)?,
        autostart: check(app, ID_AUTOSTART, "Démarrer avec Windows", app.autolaunch().is_enabled().unwrap_or(false))?,
        monitors: monitor_items(app, config.monitor_index)?,
        modules: module_items(app)?,
        appearance,
    };

    let mut screen = SubmenuBuilder::new(app, "Écran");
    for item in &items.monitors {
        screen = screen.item(item);
    }
    let mut features = SubmenuBuilder::new(app, "Modules");
    for (_, item) in &items.modules {
        features = features.item(item);
    }
    let module_menus = module_settings_menus(app)?;
    let mut menu = MenuBuilder::new(app)
        .item(&items.show)
        .item(&items.hide_fullscreen)
        .item(&screen.build()?)
        .item(&appearance_menu)
        .item(&items.autostart)
        .separator()
        .item(&features.build()?);
    for submenu in &module_menus {
        menu = menu.item(submenu);
    }
    let menu = menu
        .separator()
        .item(&MenuItemBuilder::with_id(ID_QUIT, "Quitter").build(app)?)
        .build()?;

    let mut tray = TrayIconBuilder::with_id(TRAY_ID).tooltip("ipsodynamic").menu(&menu);
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.on_menu_event(move |app, event| {
        if let Err(e) = handle(app, event.id().as_ref(), &items) {
            eprintln!("[tray] '{}' failed: {e}", event.id().as_ref());
        }
    })
    .build(app)?;
    Ok(())
}

fn handle(app: &AppHandle, id: &str, items: &TrayItems) -> Result<(), String> {
    let state = app.state::<IslandState>();
    match id {
        ID_SHOW => {
            let hidden = !state.is_user_hidden();
            state.set_user_hidden(hidden);
            items.show.set_checked(!hidden).map_err(|e| e.to_string())?;
            visibility::refresh(app)
        }
        ID_HIDE_FULLSCREEN => {
            let next = settings::apply(app, |c| c.with_hide_on_fullscreen(!c.hide_on_fullscreen));
            items.hide_fullscreen.set_checked(next.hide_on_fullscreen).map_err(|e| e.to_string())?;
            visibility::refresh(app)
        }
        ID_AUTOSTART => toggle_autostart(app, &items.autostart),
        ID_QUIT => {
            app.exit(0);
            Ok(())
        }
        other => {
            if let Some(index) = monitor_index_from_id(other) {
                return select_monitor(app, index, &items.monitors);
            }
            if let Some(choice) = appearance::parse_menu_id(other) {
                return items.appearance.select(app, choice);
            }
            if let Some(id) = module_id_from_menu_id(other) {
                return toggle_module(app, id, &items.modules);
            }
            if dispatch_to_modules(app, other)? {
                return Ok(());
            }
            Err(format!("unknown menu item '{other}'"))
        }
    }
}

fn toggle_autostart(app: &AppHandle, item: &CheckMenuItem<Wry>) -> Result<(), String> {
    let launcher = app.autolaunch();
    let enabled = launcher.is_enabled().map_err(|e| e.to_string())?;
    let result = if enabled { launcher.disable() } else { launcher.enable() };
    result.map_err(|e| e.to_string())?;
    item.set_checked(!enabled).map_err(|e| e.to_string())
}

/// The check mark always reflects the saved config, even when the toggle failed.
fn toggle_module(app: &AppHandle, id: &str, items: &[(&'static str, CheckMenuItem<Wry>)]) -> Result<(), String> {
    let enabled = app.state::<IslandState>().config().is_module_enabled(id);
    let result = module::set_enabled(app, id, !enabled);
    let saved = app.state::<IslandState>().config().is_module_enabled(id);
    if let Some((_, item)) = items.iter().find(|(m, _)| *m == id) {
        item.set_checked(saved).map_err(|e| e.to_string())?;
    }
    result
}

fn select_monitor(app: &AppHandle, index: usize, items: &[CheckMenuItem<Wry>]) -> Result<(), String> {
    let next = settings::apply(app, |c| c.with_monitor(index));
    for (i, item) in items.iter().enumerate() {
        item.set_checked(i == index).map_err(|e| e.to_string())?;
    }
    island_window::place(&island_window::window(app)?, &next)
}

#[cfg(test)]
mod tests {
    use super::monitor_index_from_id;

    #[test]
    fn parses_monitor_ids() {
        assert_eq!(monitor_index_from_id("monitor:0"), Some(0));
        assert_eq!(monitor_index_from_id("monitor:12"), Some(12));
    }

    #[test]
    fn parses_module_ids() {
        assert_eq!(super::module_id_from_menu_id("module:agents"), Some("agents"));
        assert_eq!(super::module_id_from_menu_id("module:"), None);
        assert_eq!(super::module_id_from_menu_id("monitor:1"), None);
    }

    #[test]
    fn rejects_other_ids() {
        assert_eq!(monitor_index_from_id("quit"), None);
        assert_eq!(monitor_index_from_id("monitor:x"), None);
        assert_eq!(monitor_index_from_id("monitor:-1"), None);
    }
}
