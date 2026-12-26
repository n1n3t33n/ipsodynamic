use crate::modules::agents::sessions::AgentSession;
use crate::modules::agents::store::SessionStore;
use std::sync::Arc;
use tauri::{AppHandle, Manager};

/// Settings › À propos: a fake session that finishes, to preview the pop-out.
#[tauri::command]
pub fn agents_test_notice(app: AppHandle) -> Result<(), String> {
    crate::modules::agents::send_test_notice(&app)
}

/// Current agent sessions; empty while the agents module has never been started.
#[tauri::command]
pub fn get_agent_sessions(app: AppHandle) -> Vec<AgentSession> {
    app.try_state::<Arc<SessionStore>>().map(|store| store.list()).unwrap_or_default()
}
