use crate::modules::clipboard::history::EntryPreview;
use crate::modules::clipboard::ClipboardStore;
use std::sync::Arc;
use tauri::{AppHandle, Manager, State};

fn store(app: &AppHandle) -> Result<State<'_, Arc<ClipboardStore>>, String> {
    app.try_state::<Arc<ClipboardStore>>().ok_or_else(|| "the clipboard module is off".to_owned())
}

/// One-line previews, newest first (empty while the module is off).
#[tauri::command]
pub fn get_clipboard_history(app: AppHandle) -> Vec<EntryPreview> {
    store(&app).map(|s| s.previews()).unwrap_or_default()
}

/// Puts an earlier copy back on the clipboard.
#[tauri::command]
pub fn clipboard_copy(app: AppHandle, id: u64) -> Result<(), String> {
    store(&app)?.copy_back(id)
}

#[tauri::command]
pub fn clipboard_remove(app: AppHandle, id: u64) -> Result<(), String> {
    store(&app)?.remove(&app, id);
    Ok(())
}

#[tauri::command]
pub fn clipboard_clear(app: AppHandle) -> Result<(), String> {
    store(&app)?.clear(&app);
    Ok(())
}
