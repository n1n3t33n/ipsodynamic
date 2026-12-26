use crate::core::state::IslandState;
use crate::modules::media::lyrics::{search_page_url, Lyrics, LyricsService};
use crate::modules::media::model::{MediaAction, MediaState};
use crate::modules::media::{lyrics_enabled, MediaRemote};
use std::sync::Arc;
use tauri::{AppHandle, Manager};
use tauri_plugin_opener::OpenerExt;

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

/// Lyrics of a track (cache first, then LRCLIB). Refused while the lyrics setting is off,
/// so nothing leaves the PC without the user's consent. The lookup runs off the main thread.
#[tauri::command]
pub async fn get_lyrics(app: AppHandle, title: String, artist: String, duration_ms: u64) -> Result<Lyrics, String> {
    if !lyrics_enabled(&app.state::<IslandState>().config()) {
        return Err("lyrics are turned off".into());
    }
    let service = app.try_state::<Arc<LyricsService>>().ok_or("the media module is off")?.inner().clone();
    tauri::async_runtime::spawn_blocking(move || service.lookup(&title, &artist, duration_ms))
        .await
        .map_err(|e| format!("lyrics lookup stopped: {e}"))?
}

/// Opens a Genius search for the track in the default browser. The address is built here,
/// so the island can only ever open that one site.
#[tauri::command]
pub fn open_lyrics_search(app: AppHandle, title: String, artist: String) -> Result<(), String> {
    let url = search_page_url(&title, &artist).ok_or("no title to search for")?;
    app.opener().open_url(url, None::<&str>).map_err(|e| format!("cannot open the browser: {e}"))
}
