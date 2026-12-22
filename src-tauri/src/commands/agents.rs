use crate::modules::agents::sessions::AgentSession;
use crate::modules::agents::store::SessionStore;
use std::sync::Arc;
use tauri::{AppHandle, Manager};

/// Current agent sessions; empty while the agents module has never been started.
#[tauri::command]
pub fn get_agent_sessions(app: AppHandle) -> Vec<AgentSession> {
    app.try_state::<Arc<SessionStore>>().map(|store| store.list()).unwrap_or_default()
}
