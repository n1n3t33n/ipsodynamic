use crate::modules::system::model::{SystemAction, SystemState};
use crate::modules::system::SystemRemote;
use std::sync::Arc;
use tauri::{AppHandle, Manager};

/// Last known system state (all fields empty while the module is off).
#[tauri::command]
pub fn get_system_state(app: AppHandle) -> SystemState {
    app.try_state::<Arc<SystemRemote>>().map(|remote| remote.state()).unwrap_or_default()
}

/// Set the volume or toggle mute. Validated by deserialization, run on the system worker.
#[tauri::command]
pub fn system_control(app: AppHandle, action: SystemAction) -> Result<(), String> {
    let remote = app.try_state::<Arc<SystemRemote>>().ok_or("the system module is off")?;
    remote.send(action)
}
