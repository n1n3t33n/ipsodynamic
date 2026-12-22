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

#[tauri::command]
pub fn shelf_remove(app: AppHandle, id: u64) -> Result<(), String> {
    store(&app)?.remove(&app, id);
    Ok(())
}

#[tauri::command]
pub fn shelf_clear(app: AppHandle) -> Result<(), String> {
    store(&app)?.clear(&app);
    Ok(())
}
