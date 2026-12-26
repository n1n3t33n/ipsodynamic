use crate::modules::system::model::{AppAudio, OutputDevice, SystemAction, SystemState};
use crate::modules::system::SystemRemote;
use std::sync::Arc;
use tauri::{AppHandle, Manager, State};

fn remote(app: &AppHandle) -> Result<State<'_, Arc<SystemRemote>>, String> {
    app.try_state::<Arc<SystemRemote>>().ok_or_else(|| "the system module is off".to_owned())
}

/// Last known system state (all fields empty while the module is off).
#[tauri::command]
pub fn get_system_state(app: AppHandle) -> SystemState {
    remote(&app).map(|r| r.state()).unwrap_or_default()
}

/// Volume, brightness and mixer changes. Validated by deserialization, run on the system worker.
#[tauri::command]
pub fn system_control(app: AppHandle, action: SystemAction) -> Result<(), String> {
    remote(&app)?.send(action)
}

/// The system tab opened or closed: detailed measures run only while it is open.
#[tauri::command]
pub fn system_watch(app: AppHandle, watching: bool) {
    if let Ok(remote) = remote(&app) {
        remote.watch(watching);
    }
}

/// The audio outputs, the default one marked (async, like the mixer).
#[tauri::command]
pub async fn get_audio_outputs(app: AppHandle) -> Result<Vec<OutputDevice>, String> {
    remote(&app)?.outputs()
}

/// The per-app volume mixer (async: it waits for the worker without blocking the UI thread).
#[tauri::command]
pub async fn get_audio_apps(app: AppHandle, icons: bool) -> Result<Vec<AppAudio>, String> {
    remote(&app)?.mixer(icons)
}
