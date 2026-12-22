use crate::modules::shortcuts::model::ShortcutsState;
use crate::modules::shortcuts::ShortcutsStore;
use std::sync::Arc;
use tauri::{AppHandle, Manager, State};

fn store(app: &AppHandle) -> Result<State<'_, Arc<ShortcutsStore>>, String> {
    app.try_state::<Arc<ShortcutsStore>>().ok_or_else(|| "the shortcuts module is off".to_owned())
}

/// Project folders, freshly listed (inactive and empty while the module is off). Names and ids only.
#[tauri::command]
pub fn get_shortcuts(app: AppHandle) -> ShortcutsState {
    store(&app).map(|s| s.refresh(&app)).unwrap_or_default()
}

#[tauri::command]
pub fn shortcut_open_project(app: AppHandle, id: usize) -> Result<(), String> {
    store(&app)?.open_project(id)
}

#[tauri::command]
pub fn shortcut_open_editor(app: AppHandle) -> Result<(), String> {
    store(&app)?.open_editor()
}

#[tauri::command]
pub fn shortcut_open_terminal(app: AppHandle) -> Result<(), String> {
    store(&app)?.open_terminal(&app)
}
