//! Notifications module: shows new Windows notifications of the apps you chose to
//! follow (none by default), at the detail level you chose. Read only, memory only.

#[cfg(windows)]
mod listener;
mod menu;
pub mod model;

use crate::core::module::IslandModule;
use crate::core::preferences::schema::build::{choice, field};
use crate::core::preferences::schema::Section;
use crate::core::settings;
use crate::core::state::IslandState;
use crate::core::sync::lock;
use menu::{MenuAction, NotificationMenu};
use model::{NotificationSettings, NotificationsState, RawNotification};
use std::collections::BTreeMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use serde_json::json;
use tauri::menu::Submenu;
use tauri::{AppHandle, Emitter, Manager, Wry};

pub const MODULE_ID: &str = "notifications";
pub const STATE_EVENT: &str = "notifications:state";
pub const NEW_EVENT: &str = "notifications:new";

fn user_settings(app: &AppHandle) -> NotificationSettings {
    NotificationSettings::from_value(app.state::<IslandState>().config().module_setting(MODULE_ID))
}

fn save_settings(app: &AppHandle, next: &NotificationSettings) {
    settings::apply(app, |c| c.with_module_setting(MODULE_ID, next.to_value()));
}

/// Shared between the worker, the tray menu and the commands.
#[derive(Default)]
pub struct NotificationsShared {
    active: AtomicBool,
    batch: Mutex<Vec<RawNotification>>,
    known_apps: Mutex<BTreeMap<String, String>>,
    menu: Mutex<Option<NotificationMenu>>,
    last: Mutex<NotificationsState>,
}

impl NotificationsShared {
    pub fn current(&self, app: &AppHandle) -> NotificationsState {
        if !self.active.load(Ordering::Relaxed) {
            return NotificationsState::default();
        }
        model::state(&lock(&self.batch), &user_settings(app))
    }

    /// Emits the state when it changed.
    fn publish(&self, app: &AppHandle) {
        let next = self.current(app);
        {
            let mut last = lock(&self.last);
            if *last == next {
                return;
            }
            *last = next.clone();
        }
        if let Err(e) = app.emit(STATE_EVENT, next) {
            eprintln!("[notifications] cannot notify the UI: {e}");
        }
    }

    fn ingest(&self, app: &AppHandle, batch: Vec<RawNotification>, fresh: &[RawNotification]) {
        self.learn_apps(app, &batch);
        let settings = user_settings(app);
        *lock(&self.batch) = batch;
        let newest = fresh.iter().filter(|n| settings.follows(&n.app_key)).max_by_key(|n| n.created_ms);
        if let Some(note) = newest
            && let Err(e) = app.emit(NEW_EVENT, model::view(note, settings.detail))
        {
            eprintln!("[notifications] cannot notify the UI: {e}");
        }
        self.publish(app);
    }

    /// New apps become available in the "Applications suivies" menu. Menu changes run on
    /// the main thread, like menu clicks, so the menu lock is never held while waiting on it.
    fn learn_apps(&self, app: &AppHandle, batch: &[RawNotification]) {
        let known = {
            let mut known = lock(&self.known_apps);
            let before = known.len();
            known.extend(model::apps_in(batch));
            if known.len() == before {
                return;
            }
            known.clone()
        };
        let handle = app.clone();
        let queued = app.run_on_main_thread(move || {
            let Some(shared) = handle.try_state::<Arc<NotificationsShared>>() else { return };
            let settings = user_settings(&handle);
            if let Some(menu) = lock(&shared.menu).as_mut()
                && let Err(e) = menu.add_apps(&handle, &known, &settings)
            {
                eprintln!("[notifications] cannot update the menu: {e}");
            }
        });
        if let Err(e) = queued {
            eprintln!("[notifications] cannot update the menu: {e}");
        }
    }

    fn forget(&self) {
        lock(&self.batch).clear();
    }

    /// The detail level was changed in the settings window: tick it in the menu, redraw.
    fn apply_saved(&self, app: &AppHandle) {
        if let Some(menu) = lock(&self.menu).as_ref()
            && let Err(e) = menu.show_detail(user_settings(app).detail)
        {
            eprintln!("[notifications] cannot update the menu: {e}");
        }
        self.publish(app);
    }

    fn on_menu(&self, app: &AppHandle, action: MenuAction) -> Result<(), String> {
        let current = user_settings(app);
        let menu = lock(&self.menu);
        let menu = menu.as_ref().ok_or("the notifications menu is not ready")?;
        let next = match action {
            MenuAction::Detail(detail) => current.with_detail(detail),
            MenuAction::ToggleApp(index) => {
                let (key, name) = menu.app_at(index).ok_or("unknown application")?;
                current.with_app_toggled(&key, &name)
            }
        };
        if next.detail == current.detail {
            save_settings(app, &next);
        } else {
            // Through the settings store, so an open settings window shows the new level too.
            let detail = serde_json::to_value(next.detail).map_err(|e| e.to_string())?;
            crate::core::preferences::set(app, MODULE_ID, "detail", &detail)?;
        }
        menu.show_detail(next.detail).map_err(|e| e.to_string())?;
        menu.sync_apps(&next).map_err(|e| e.to_string())
    }
}

#[cfg(windows)]
fn watch(app: AppHandle, shared: Arc<NotificationsShared>, stop: Arc<AtomicBool>) {
    use std::time::Duration;
    const POLL: Duration = Duration::from_millis(1500);

    let reader = match listener::Listener::open() {
        Ok(reader) => reader,
        Err(e) => {
            // Nothing to show: the island must not suggest following apps it cannot read.
            eprintln!("[notifications] {e}");
            shared.active.store(false, Ordering::Relaxed);
            return shared.publish(&app);
        }
    };
    let mut tracker = model::Tracker::default();
    let mut last_error: Option<String> = None;
    while !stop.load(Ordering::Relaxed) {
        match reader.read_all() {
            Ok(batch) => {
                let (next, fresh) = tracker.observe(&batch);
                tracker = next;
                last_error = None;
                if !stop.load(Ordering::Relaxed) {
                    shared.ingest(&app, batch, &fresh);
                }
            }
            Err(e) => {
                if last_error.as_deref() != Some(e.as_str()) {
                    eprintln!("[notifications] cannot read notifications: {e}");
                }
                last_error = Some(e);
            }
        }
        thread::sleep(POLL);
    }
}

#[cfg(not(windows))]
fn watch(_: AppHandle, _: Arc<NotificationsShared>, _: Arc<AtomicBool>) {
    eprintln!("[notifications] notifications are only available on Windows");
}

#[derive(Default)]
pub struct NotificationsModule {
    running: Mutex<Option<Arc<AtomicBool>>>,
    shared: Arc<NotificationsShared>,
}

impl IslandModule for NotificationsModule {
    fn id(&self) -> &'static str {
        MODULE_ID
    }

    fn label(&self) -> &'static str {
        "Notifications Windows"
    }

    fn start(&self, app: &AppHandle) -> Result<(), String> {
        let mut running = lock(&self.running);
        if running.is_some() {
            return Ok(());
        }
        if app.try_state::<Arc<NotificationsShared>>().is_none() {
            app.manage(self.shared.clone());
        }
        self.shared.active.store(true, Ordering::Relaxed);
        let stop = Arc::new(AtomicBool::new(false));
        let (handle, shared, flag) = (app.clone(), self.shared.clone(), stop.clone());
        thread::Builder::new()
            .name("notifications".into())
            .spawn(move || watch(handle, shared, flag))
            .map_err(|e| format!("cannot start the notifications watcher: {e}"))?;
        *running = Some(stop);
        Ok(())
    }

    fn stop(&self) {
        if let Some(stop) = lock(&self.running).take() {
            stop.store(true, Ordering::Relaxed);
        }
        self.shared.active.store(false, Ordering::Relaxed);
        self.shared.forget();
    }

    fn deactivate(&self, app: &AppHandle) -> Result<(), String> {
        self.shared.publish(app);
        Ok(())
    }

    /// Same storage as the tray menu (`detail`); the followed apps stay in the menu, which
    /// lists the apps seen so far.
    fn settings_section(&self) -> Option<Section> {
        Some(Section {
            id: MODULE_ID.into(),
            label: "Notifications".into(),
            icon: "bell".into(),
            fields: vec![field(
                "Affichage",
                "detail",
                "Ce que l'île montre",
                choice(&[("full", "Appli, titre et début du texte"), ("title", "Appli et titre"), ("app-only", "Nom de l'appli seulement")]),
                json!("full"),
            )
            .help("Toute personne qui voit l'écran le voit aussi. Les applis suivies se choisissent dans le menu de l'icône (Notifications).")],
        })
    }

    fn settings_changed(&self, app: &AppHandle) {
        self.shared.apply_saved(app);
    }

    fn settings_menu(&self, app: &AppHandle) -> tauri::Result<Option<Submenu<Wry>>> {
        let settings = user_settings(app);
        let known = {
            let mut known = lock(&self.shared.known_apps);
            known.extend(settings.followed_apps.clone());
            known.clone()
        };
        let (submenu, menu) = NotificationMenu::build(app, &settings, &known)?;
        *lock(&self.shared.menu) = Some(menu);
        Ok(Some(submenu))
    }

    fn on_menu(&self, app: &AppHandle, id: &str) -> Result<bool, String> {
        let Some(action) = menu::parse(id) else { return Ok(false) };
        self.shared.on_menu(app, action)?;
        self.shared.publish(app);
        Ok(true)
    }
}
