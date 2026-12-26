//! Pinned apps: a grid of tiles in the island that open a web address, an app link
//! (`ms-settings:`), a program or shortcut, or a built-in tool (VS Code, terminal).
//! The UI sends ids; targets are checked by `model::classify` when pinned and again when
//! opened. No folder is listed or opened: only files the user pinned themselves.

mod icon_image;
pub(crate) mod icons;
pub mod model;

use crate::core::drop_target::{self, DropTarget};
use crate::core::island_window;
use crate::core::module::IslandModule;
use crate::core::preferences::schema::build::{field, range};
use crate::core::preferences::schema::{FieldKind, Section};
use crate::core::settings;
use crate::core::state::IslandState;
use crate::core::sync::lock;
use model::{AppView, AppsSettings, AppsState, PinnedApp, TargetKind};
use serde_json::json;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};
use std::{env, fs};
use tauri::{AppHandle, DragDropEvent, Emitter, Manager, WindowEvent};
use tauri_plugin_opener::OpenerExt;

pub const MODULE_ID: &str = "shortcuts";
pub const STATE_EVENT: &str = "apps:state";
pub const HOVER_EVENT: &str = "apps:hover";
pub const REFUSED_EVENT: &str = "apps:refused";
/// A dropped `.url` file larger than this is not an internet shortcut.
const MAX_URL_FILE_BYTES: u64 = 16 * 1024;
/// Files taken from one drop.
const MAX_DROPPED: usize = 6;

fn settings_of(app: &AppHandle) -> AppsSettings {
    AppsSettings::from_value(app.state::<IslandState>().config().module_setting(MODULE_ID))
}

fn saved(app: &AppHandle) -> Vec<PinnedApp> {
    settings_of(app).effective()
}

/// The file whose icon a tile shows with "real icons": the pinned program, or VS Code.
fn icon_source(view: &AppView) -> Option<PathBuf> {
    match view.kind {
        TargetKind::File => Some(PathBuf::from(&view.target)).filter(|p| p.is_file()),
        TargetKind::Tool if view.target == model::TOOL_EDITOR => find_editor(),
        _ => None,
    }
}

fn save(app: &AppHandle, apps: Vec<PinnedApp>) {
    settings::apply(app, |c| c.with_module_setting(MODULE_ID, model::with_apps(c.module_setting(MODULE_ID), &apps)));
}

fn find_editor() -> Option<PathBuf> {
    let local = env::var_os("LOCALAPPDATA").map(PathBuf::from);
    let program_files = env::var_os("ProgramFiles").map(PathBuf::from);
    let path_dirs: Vec<PathBuf> = env::var_os("PATH").map(|p| env::split_paths(&p).collect()).unwrap_or_default();
    model::editor_candidates(local.as_deref(), program_files.as_deref(), &path_dirs).into_iter().find(|p| p.is_file())
}

fn spawn(command: &mut Command, what: &str) -> Result<(), String> {
    command.spawn().map(drop).map_err(|e| format!("cannot open {what}: {e}"))
}

/// Windows Terminal when available, otherwise PowerShell in its own window; in the home folder.
fn open_terminal(home: &Path) -> Result<(), String> {
    if Command::new("wt.exe").arg("-d").arg(home).spawn().is_ok() {
        return Ok(());
    }
    spawn(Command::new("powershell.exe").arg("-NoExit").current_dir(home), "a terminal")
}

fn open_tool(app: &AppHandle, target: &str) -> Result<(), String> {
    match target {
        model::TOOL_EDITOR => spawn(&mut Command::new(find_editor().ok_or("VS Code introuvable")?), "VS Code"),
        model::TOOL_TERMINAL => open_terminal(&app.path().home_dir().map_err(|e| format!("no home directory: {e}"))?),
        other => Err(format!("unknown tool '{other}'")),
    }
}

/// Opens a pinned target, checked again here (the config file may have been edited by hand).
fn open_target(app: &AppHandle, target: &str) -> Result<(), String> {
    match model::classify(target)? {
        TargetKind::Tool => open_tool(app, target),
        TargetKind::Web | TargetKind::Protocol => app.opener().open_url(target, None::<&str>).map_err(|e| e.to_string()),
        TargetKind::File => {
            if !Path::new(target).is_file() {
                return Err("fichier introuvable (déplacé ou supprimé ?)".into());
            }
            app.opener().open_path(target, None::<&str>).map_err(|e| e.to_string())
        }
    }
}

/// A dropped file becomes a tile: an internet shortcut gives its address, anything else its path.
/// Folders are not pinned.
fn pin_from_drop(path: &Path) -> Option<(String, String)> {
    if !path.is_file() {
        return None;
    }
    let is_url_file = path.extension().is_some_and(|e| e.eq_ignore_ascii_case("url"));
    if is_url_file && fs::metadata(path).is_ok_and(|m| m.len() <= MAX_URL_FILE_BYTES) {
        let address = fs::read_to_string(path).ok().and_then(|text| model::internet_shortcut_url(&text))?;
        let label = path.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
        return Some((label, address));
    }
    Some((String::new(), path.to_string_lossy().into_owned()))
}

#[derive(Default)]
pub struct AppsStore {
    enabled: AtomicBool,
    next_id: AtomicU64,
    /// Icons already read from Windows, by file (None = Windows had none).
    icons: Mutex<HashMap<PathBuf, Option<String>>>,
}

impl AppsStore {
    fn ensure_enabled(&self) -> Result<(), String> {
        if self.enabled.load(Ordering::Relaxed) { Ok(()) } else { Err("the apps module is off".to_owned()) }
    }

    /// Unique enough for a list of at most 18 tiles: time plus a counter.
    fn new_id(&self) -> String {
        let ms = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis());
        format!("app-{ms}-{}", self.next_id.fetch_add(1, Ordering::Relaxed))
    }

    pub fn state(&self, app: &AppHandle) -> AppsState {
        if !self.enabled.load(Ordering::Relaxed) {
            return AppsState::default();
        }
        let settings = settings_of(app);
        let state = model::state(&settings.effective());
        if settings.real_icons { self.with_icons(state) } else { state }
    }

    /// Adds the programs' own icons, reading from Windows only those not seen yet.
    fn with_icons(&self, state: AppsState) -> AppsState {
        let sources: Vec<Option<PathBuf>> = state.apps.iter().map(icon_source).collect();
        let missing: Vec<PathBuf> = {
            let cache = lock(&self.icons);
            let mut wanted: Vec<PathBuf> = sources.iter().flatten().filter(|p| !cache.contains_key(*p)).cloned().collect();
            wanted.sort();
            wanted.dedup();
            wanted
        };
        let read = icons::file_icons(missing);
        let mut cache = lock(&self.icons);
        cache.extend(read);
        let apps = state
            .apps
            .into_iter()
            .zip(sources)
            .map(|(view, source)| AppView { icon: source.and_then(|p| cache.get(&p).cloned().flatten()), ..view })
            .collect();
        AppsState { apps, ..state }
    }

    fn publish(&self, app: &AppHandle) -> AppsState {
        let state = self.state(app);
        if let Err(e) = app.emit(STATE_EVENT, &state) {
            eprintln!("[apps] cannot notify the UI: {e}");
        }
        state
    }

    pub fn open(&self, app: &AppHandle, id: &str) -> Result<(), String> {
        self.ensure_enabled()?;
        let target = saved(app).into_iter().find(|a| a.id == id).map(|a| a.target).ok_or("cette app n'est plus épinglée")?;
        open_target(app, &target)
    }

    pub fn add(&self, app: &AppHandle, label: &str, target: &str) -> Result<AppsState, String> {
        self.ensure_enabled()?;
        save(app, model::with_added(&saved(app), label, target, self.new_id())?);
        Ok(self.publish(app))
    }

    pub fn remove(&self, app: &AppHandle, id: &str) -> Result<AppsState, String> {
        self.ensure_enabled()?;
        save(app, model::without(&saved(app), id));
        Ok(self.publish(app))
    }

    pub fn reorder(&self, app: &AppHandle, ids: &[String]) -> Result<AppsState, String> {
        self.ensure_enabled()?;
        save(app, model::reordered(&saved(app), ids)?);
        Ok(self.publish(app))
    }

    /// Back to the starting tiles.
    pub fn reset(&self, app: &AppHandle) -> Result<AppsState, String> {
        self.ensure_enabled()?;
        save(app, model::default_apps());
        Ok(self.publish(app))
    }

    /// Pins what was dropped; files that cannot be pinned are skipped, the first refusal reported.
    fn add_dropped(&self, app: &AppHandle, paths: &[PathBuf]) {
        let mut apps = saved(app);
        let mut refused = None;
        for (label, target) in paths.iter().take(MAX_DROPPED).filter_map(|p| pin_from_drop(p)) {
            match model::with_added(&apps, &label, &target, self.new_id()) {
                Ok(next) => apps = next,
                Err(e) => refused = refused.or(Some(e)),
            }
        }
        save(app, apps);
        self.publish(app);
        if let Some(reason) = refused
            && let Err(e) = app.emit(REFUSED_EVENT, reason)
        {
            eprintln!("[apps] cannot notify the UI: {e}");
        }
    }

    fn on_window_event(&self, app: &AppHandle, event: &WindowEvent) {
        if !self.enabled.load(Ordering::Relaxed) || drop_target::current(app) != DropTarget::Apps {
            return;
        }
        let WindowEvent::DragDrop(drag) = event else { return };
        let hover = |on: bool| {
            if let Err(e) = app.emit(HOVER_EVENT, on) {
                eprintln!("[apps] cannot notify the UI: {e}");
            }
        };
        match drag {
            DragDropEvent::Enter { .. } => hover(true),
            DragDropEvent::Leave => hover(false),
            DragDropEvent::Drop { paths, .. } => {
                hover(false);
                self.add_dropped(app, paths);
            }
            _ => {}
        }
    }
}

#[derive(Default)]
pub struct ShortcutsModule {
    listening: AtomicBool,
    store: Arc<AppsStore>,
}

impl IslandModule for ShortcutsModule {
    fn id(&self) -> &'static str {
        MODULE_ID
    }

    fn label(&self) -> &'static str {
        "Apps épinglées"
    }

    fn start(&self, app: &AppHandle) -> Result<(), String> {
        if app.try_state::<Arc<AppsStore>>().is_none() {
            app.manage(self.store.clone());
        }
        // Window listeners cannot be removed: install once, gate with `enabled`.
        if !self.listening.swap(true, Ordering::SeqCst) {
            let window = island_window::window(app)?;
            let (handle, store) = (app.clone(), self.store.clone());
            window.on_window_event(move |event| store.on_window_event(&handle, event));
        }
        self.store.enabled.store(true, Ordering::Relaxed);
        self.store.publish(app);
        Ok(())
    }

    fn stop(&self) {
        self.store.enabled.store(false, Ordering::Relaxed);
    }

    fn settings_section(&self) -> Option<Section> {
        Some(Section {
            id: MODULE_ID.into(),
            label: "Apps".into(),
            icon: "layout-grid".into(),
            fields: vec![
                field("Grille", "columns", "Tuiles par ligne", range(4.0, 8.0, 1.0, ""), json!(6)),
                field("Grille", "showLabels", "Noms sous les tuiles", FieldKind::Toggle, json!(true)),
                field("Grille", model::REAL_ICONS_KEY, "Utiliser les vraies icônes", FieldKind::Toggle, json!(false)).help(
                    "Montre l'icône Windows des programmes et raccourcis épinglés, et celle de VS Code. Les sites et les liens d'apps gardent leur pastille.",
                ),
            ],
        })
    }

    /// "Real icons" switched: read them again, so a changed program icon shows up too.
    fn settings_changed(&self, app: &AppHandle) {
        lock(&self.store.icons).clear();
        if self.store.enabled.load(Ordering::Relaxed) {
            self.store.publish(app);
        }
    }

    fn deactivate(&self, app: &AppHandle) -> Result<(), String> {
        self.store.publish(app);
        Ok(())
    }
}
