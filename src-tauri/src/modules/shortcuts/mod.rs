//! Shortcuts module: open a project folder in VS Code, VS Code itself, or a terminal,
//! from the expanded island. Programs are started directly (no shell), with paths
//! that come from our own folder listing; the UI only sends ids.

pub mod model;

use crate::core::module::IslandModule;
use crate::core::state::IslandState;
use crate::core::sync::lock;
use model::{FolderEntry, Project, ShortcutSettings, ShortcutsState};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::{env, fs};
use tauri::{AppHandle, Emitter, Manager};

pub const MODULE_ID: &str = "shortcuts";
pub const PROJECTS_EVENT: &str = "shortcuts:projects";

fn home(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().home_dir().map_err(|e| format!("no home directory: {e}"))
}

fn roots(app: &AppHandle) -> Result<Vec<PathBuf>, String> {
    let config = app.state::<IslandState>().config();
    Ok(ShortcutSettings::from_value(config.module_setting(MODULE_ID)).effective_roots(&home(app)?))
}

/// Sub-folders of every root; a missing or unreadable root just contributes nothing.
fn scan(roots: &[PathBuf]) -> Vec<Project> {
    let entries = roots
        .iter()
        .filter_map(|root| fs::read_dir(root).ok())
        .flat_map(|dir| dir.flatten())
        .map(|e| FolderEntry {
            name: e.file_name().to_string_lossy().into_owned(),
            is_dir: e.file_type().is_ok_and(|t| t.is_dir()),
            path: e.path(),
        })
        .collect();
    model::projects_from(entries)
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

fn open_editor(folder: Option<&Path>) -> Result<(), String> {
    let editor = find_editor().ok_or("VS Code introuvable")?;
    let mut command = Command::new(editor);
    if let Some(folder) = folder {
        command.arg(folder);
    }
    spawn(&mut command, "VS Code")
}

/// Windows Terminal when available, otherwise PowerShell in its own window.
fn open_terminal(folder: &Path) -> Result<(), String> {
    let terminal = Command::new("wt.exe").arg("-d").arg(folder).spawn();
    if terminal.is_ok() {
        return Ok(());
    }
    spawn(Command::new("powershell.exe").arg("-NoExit").current_dir(folder), "a terminal")
}

#[derive(Default)]
pub struct ShortcutsStore {
    enabled: AtomicBool,
    projects: Mutex<Vec<Project>>,
}

impl ShortcutsStore {
    /// Re-reads the project folders (cheap: one directory listing per root).
    pub fn refresh(&self, app: &AppHandle) -> ShortcutsState {
        if !self.enabled.load(Ordering::Relaxed) {
            return ShortcutsState::default();
        }
        let projects = match roots(app) {
            Ok(roots) => scan(&roots),
            Err(e) => {
                eprintln!("[shortcuts] {e}");
                Vec::new()
            }
        };
        let state = ShortcutsState { active: true, projects: model::views(&projects) };
        *lock(&self.projects) = projects;
        state
    }

    fn publish(&self, app: &AppHandle) {
        if let Err(e) = app.emit(PROJECTS_EVENT, self.refresh(app)) {
            eprintln!("[shortcuts] cannot notify the UI: {e}");
        }
    }

    fn ensure_enabled(&self) -> Result<(), String> {
        if self.enabled.load(Ordering::Relaxed) {
            Ok(())
        } else {
            Err("the shortcuts module is off".to_owned())
        }
    }

    /// Opens a listed project in VS Code. Ids come from the last listing sent to the UI.
    pub fn open_project(&self, id: usize) -> Result<(), String> {
        self.ensure_enabled()?;
        let path = lock(&self.projects).get(id).map(|p| p.path.clone()).ok_or("unknown project")?;
        open_editor(Some(&path))
    }

    pub fn open_editor(&self) -> Result<(), String> {
        self.ensure_enabled()?;
        open_editor(None)
    }

    /// A terminal in the first projects folder that exists, else in the home folder.
    pub fn open_terminal(&self, app: &AppHandle) -> Result<(), String> {
        self.ensure_enabled()?;
        let folder = roots(app)?.into_iter().find(|r| r.is_dir()).map_or_else(|| home(app), Ok)?;
        open_terminal(&folder)
    }
}

#[derive(Default)]
pub struct ShortcutsModule {
    store: Arc<ShortcutsStore>,
}

impl IslandModule for ShortcutsModule {
    fn id(&self) -> &'static str {
        MODULE_ID
    }

    fn label(&self) -> &'static str {
        "Raccourcis (projets, VS Code, terminal)"
    }

    fn start(&self, app: &AppHandle) -> Result<(), String> {
        if app.try_state::<Arc<ShortcutsStore>>().is_none() {
            app.manage(self.store.clone());
        }
        self.store.enabled.store(true, Ordering::Relaxed);
        self.store.publish(app);
        Ok(())
    }

    fn stop(&self) {
        self.store.enabled.store(false, Ordering::Relaxed);
        lock(&self.store.projects).clear();
    }

    fn deactivate(&self, app: &AppHandle) -> Result<(), String> {
        self.store.publish(app);
        Ok(())
    }
}
