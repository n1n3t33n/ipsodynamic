use crate::core::drop_target::{DropRouter, DropTarget};
use crate::modules::shortcuts::model::AppsState;
use crate::modules::shortcuts::AppsStore;
use std::sync::Arc;
use tauri::{AppHandle, Manager, State};

fn store(app: &AppHandle) -> Result<State<'_, Arc<AppsStore>>, String> {
    app.try_state::<Arc<AppsStore>>().ok_or_else(|| "the apps module is off".to_owned())
}

/// The pinned apps and the presets (inactive and empty while the module is off).
#[tauri::command]
pub fn get_apps(app: AppHandle) -> AppsState {
    store(&app).map(|s| s.state(&app)).unwrap_or_default()
}

#[tauri::command]
pub fn apps_open(app: AppHandle, id: String) -> Result<(), String> {
    store(&app)?.open(&app, &id)
}

/// `target` is checked in Rust (`model::classify`); an empty label is derived from it.
#[tauri::command]
pub fn apps_add(app: AppHandle, label: String, target: String) -> Result<AppsState, String> {
    store(&app)?.add(&app, &label, &target)
}

#[tauri::command]
pub fn apps_remove(app: AppHandle, id: String) -> Result<AppsState, String> {
    store(&app)?.remove(&app, &id)
}

#[tauri::command]
pub fn apps_reorder(app: AppHandle, ids: Vec<String>) -> Result<AppsState, String> {
    store(&app)?.reorder(&app, &ids)
}

#[tauri::command]
pub fn apps_reset(app: AppHandle) -> Result<AppsState, String> {
    store(&app)?.reset(&app)
}

/// Files dropped on the island go to the shelf, or to the apps while their page is open.
#[tauri::command]
pub fn set_drop_target(router: State<'_, DropRouter>, target: DropTarget) {
    router.set(target);
}
