use crate::modules::media::model::{MediaAction, MediaState};
use crate::modules::media::MediaRemote;
use std::sync::Arc;
use tauri::{AppHandle, Manager};

/// Last known media state; None when nothing plays or the module is off.
#[tauri::command]
pub fn get_media_state(app: AppHandle) -> Option<MediaState> {
    app.try_state::<Arc<MediaRemote>>().and_then(|remote| remote.state())
}

/// Play/pause, next or previous. The action is validated by deserialization and run on
/// the media worker thread, so the UI never waits on Windows.
#[tauri::command]
pub fn media_control(app: AppHandle, action: MediaAction) -> Result<(), String> {
    let remote = app.try_state::<Arc<MediaRemote>>().ok_or("the media module is off")?;
    remote.send(action)
}
