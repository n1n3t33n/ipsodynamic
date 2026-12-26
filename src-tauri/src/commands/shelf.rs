use crate::modules::shelf::model::ShelfView;
use crate::modules::shelf::{self, ShelfStore};
use std::sync::Arc;
use tauri::{AppHandle, Manager, State};

fn store(app: &AppHandle) -> Result<State<'_, Arc<ShelfStore>>, String> {
    app.try_state::<Arc<ShelfStore>>().ok_or_else(|| "the shelf module is off".to_owned())
}

#[tauri::command]
pub fn get_shelf(app: AppHandle) -> Vec<ShelfView> {
    store(&app).map(|s| s.views()).unwrap_or_default()
}

/// Drags a shelf item out of the island. Only ids are accepted: the UI never sends paths.
#[tauri::command]
pub fn shelf_drag_out(app: AppHandle, id: u64) -> Result<(), String> {
    let path = store(&app)?.existing_path(id)?;
    shelf::drag_out(&app, path)
}

/// Ctrl+V on the island; returns how many copied files were added.
#[tauri::command]
pub fn shelf_paste(app: AppHandle) -> Result<usize, String> {
    store(&app)?.paste(&app)
}

#[tauri::command]
pub fn shelf_remove(app: AppHandle, id: u64) -> Result<(), String> {
    store(&app)?.remove(&app, id);
    Ok(())
}

/// Bundles the shelf into a ZIP in Downloads; `day` (2026-12-26) names it. Off the main
/// thread: a large folder takes a while.
#[tauri::command]
pub async fn shelf_bundle(app: AppHandle, day: String) -> Result<(), String> {
    let store = store(&app)?.inner().clone();
    tauri::async_runtime::spawn_blocking(move || store.bundle(&app, &day)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn shelf_clear(app: AppHandle) -> Result<(), String> {
    store(&app)?.clear(&app);
    Ok(())
}
