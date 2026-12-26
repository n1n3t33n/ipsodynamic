//! Agents module: shows Claude Code sessions on the island.
//! Claude Code calls a loopback HTTP hook (installed in its settings.json when the user
//! turns the module on); the island keeps a small session model and pushes it to the UI.

pub mod installer;
mod server;
pub mod sessions;
pub mod store;
mod token;

use crate::core::clock::now_ms;
use crate::core::module::IslandModule;
use serde_json::Value;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use store::SessionStore;
use tauri::{AppHandle, Emitter, Manager};

pub const MODULE_ID: &str = "agents";
pub const SESSIONS_EVENT: &str = "agents:sessions";
/// Fixed so the URL written in Claude Code's settings stays valid across restarts.
pub const HOOK_PORT: u16 = 47831;
/// A session silent this long is considered gone (terminal closed without SessionEnd).
const STALE_AFTER_MS: u64 = 30 * 60 * 1000;
const PRUNE_EVERY_TICKS: u32 = 60;
const TICK: Duration = Duration::from_secs(1);

#[derive(Default)]
pub struct AgentsModule {
    running: Mutex<Option<Running>>,
    store: Arc<SessionStore>,
}


fn claude_settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    let home = app.path().home_dir().map_err(|e| format!("no home directory: {e}"))?;
    let env = std::env::var("CLAUDE_CONFIG_DIR").ok();
    Ok(installer::settings_path(&home, env.as_deref()))
}

fn publish(app: &AppHandle, list: Vec<sessions::AgentSession>) {
    if let Err(e) = app.emit(SESSIONS_EVENT, list) {
        eprintln!("[agents] cannot notify the UI: {e}");
    }
}

fn on_hook(app: &AppHandle, store: &SessionStore, json: &Value) {
    match sessions::parse_hook(json) {
        Ok(input) => publish(app, store.apply(&input, now_ms())),
        Err(e) => eprintln!("[agents] ignored hook payload: {e}"),
    }
}

const TEST_SESSION: &str = "ipsodynamic-test";
/// Long enough for the "agent finished" pop-out to show before the test session goes away.
const TEST_SESSION_LIFETIME: Duration = Duration::from_secs(10);

/// Plays a short fake session (starts working, then finishes) through the same path as a real
/// hook, so the user can check what a finished agent looks like. It disappears by itself.
pub fn send_test_notice(app: &AppHandle) -> Result<(), String> {
    let store = app.try_state::<Arc<SessionStore>>().ok_or("the agents module is off")?.inner().clone();
    let event = |name: &str| serde_json::json!({ "session_id": TEST_SESSION, "hook_event_name": name, "cwd": "Test" });
    on_hook(app, &store, &event("UserPromptSubmit"));
    on_hook(app, &store, &event("Stop"));
    let app = app.clone();
    thread::spawn(move || {
        thread::sleep(TEST_SESSION_LIFETIME);
        on_hook(&app, &store, &event("SessionEnd"));
    });
    Ok(())
}

fn spawn_pruner(app: AppHandle, store: Arc<SessionStore>, stop: Arc<AtomicBool>) {
    thread::spawn(move || {
        let mut ticks = 0u32;
        while !stop.load(Ordering::Relaxed) {
            thread::sleep(TICK);
            ticks = ticks.wrapping_add(1);
            if !ticks.is_multiple_of(PRUNE_EVERY_TICKS) {
                continue;
            }
            if let Some(list) = store.prune(now_ms(), STALE_AFTER_MS) {
                publish(&app, list);
            }
        }
    });
}

fn remove_hooks(path: &Path) -> Result<(), String> {
    installer::update_file(path, |s| Ok(installer::without_ours(s))).map(|_| ())
}

/// While running, our hooks exist in Claude Code's settings; they go away with the server
/// (on quit, on disable), so no other program can later receive them on our port.
struct Running {
    stop: Arc<AtomicBool>,
    settings: PathBuf,
}

impl AgentsModule {
    fn lock_running(&self) -> std::sync::MutexGuard<'_, Option<Running>> {
        self.running.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn handler(&self, app: &AppHandle, stop: &Arc<AtomicBool>) -> server::HookHandler {
        let (app, store, stop) = (app.clone(), self.store.clone(), stop.clone());
        Arc::new(move |json| {
            if !stop.load(Ordering::Relaxed) {
                on_hook(&app, &store, &json);
            }
        })
    }
}

impl IslandModule for AgentsModule {
    fn id(&self) -> &'static str {
        MODULE_ID
    }

    fn label(&self) -> &'static str {
        "Suivi de Claude Code"
    }

    fn start(&self, app: &AppHandle) -> Result<(), String> {
        let mut running = self.lock_running();
        if running.is_some() {
            return Ok(());
        }
        if app.try_state::<Arc<SessionStore>>().is_none() {
            app.manage(self.store.clone());
        }
        let config_dir = app.path().app_config_dir().map_err(|e| format!("no config directory: {e}"))?;
        let token = token::load_or_create(&config_dir)?;
        let settings = claude_settings_path(app)?;

        let stop = Arc::new(AtomicBool::new(false));
        let port = match server::spawn(HOOK_PORT, token.clone(), stop.clone(), self.handler(app, &stop)) {
            Ok(port) => port,
            Err(e) => {
                // Port taken: make sure no hook left by a crash points to whoever holds it.
                let cleanup = remove_hooks(&settings).err().map(|c| format!("; cleanup failed: {c}"));
                return Err(format!("{e}{}", cleanup.unwrap_or_default()));
            }
        };
        if let Err(e) = installer::update_file(&settings, |s| installer::with_ours(s, port, &token)) {
            stop.store(true, Ordering::Relaxed);
            return Err(format!("cannot connect Claude Code: {e}"));
        }
        spawn_pruner(app.clone(), self.store.clone(), stop.clone());
        *running = Some(Running { stop, settings });
        Ok(())
    }

    fn stop(&self) {
        let Some(running) = self.lock_running().take() else { return };
        running.stop.store(true, Ordering::Relaxed);
        self.store.clear();
        if let Err(e) = remove_hooks(&running.settings) {
            eprintln!("[agents] cannot remove Claude Code hooks: {e}");
        }
    }

    /// Also cleans hooks left behind by a crash, even if the module was not running.
    fn deactivate(&self, app: &AppHandle) -> Result<(), String> {
        self.store.clear();
        publish(app, Vec::new());
        remove_hooks(&claude_settings_path(app)?)
    }
}
