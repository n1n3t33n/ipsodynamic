//! Clipboard module: remembers the texts you copy (memory only, never written to disk),
//! lets you copy one back from the island, and forgets everything when switched off.

pub mod history;
#[cfg(windows)]
mod reader;

use crate::core::clock::now_ms;
use crate::core::module::IslandModule;
use history::{EntryPreview, History};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread;
use tauri::{AppHandle, Emitter, Manager};

pub const MODULE_ID: &str = "clipboard";
pub const HISTORY_EVENT: &str = "clipboard:history";

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// Shared with the commands. Holds full texts; only previews leave it.
#[derive(Default)]
pub struct ClipboardStore {
    history: Mutex<History>,
}

impl ClipboardStore {
    pub fn previews(&self) -> Vec<EntryPreview> {
        lock(&self.history).previews()
    }

    fn publish(&self, app: &AppHandle) {
        if let Err(e) = app.emit(HISTORY_EVENT, self.previews()) {
            eprintln!("[clipboard] cannot notify the UI: {e}");
        }
    }

    fn record(&self, app: &AppHandle, text: &str) {
        let changed = {
            let mut history = lock(&self.history);
            match history.with_copy(text, now_ms()) {
                Some(next) => {
                    *history = next;
                    true
                }
                None => false,
            }
        };
        if changed {
            self.publish(app);
        }
    }

    pub fn remove(&self, app: &AppHandle, id: u64) {
        {
            let mut history = lock(&self.history);
            *history = history.without(id);
        }
        self.publish(app);
    }

    pub fn clear(&self, app: &AppHandle) {
        self.forget();
        self.publish(app);
    }

    fn forget(&self) {
        let mut history = lock(&self.history);
        *history = history.cleared();
    }

    /// Puts an entry back on the clipboard; the watcher then moves it to the top.
    pub fn copy_back(&self, id: u64) -> Result<(), String> {
        let text = lock(&self.history).find(id).map(|e| e.text.clone()).ok_or("this entry no longer exists")?;
        write_text(&text)
    }
}

#[cfg(windows)]
fn write_text(text: &str) -> Result<(), String> {
    reader::write_text(text)
}

#[cfg(not(windows))]
fn write_text(_: &str) -> Result<(), String> {
    Err("clipboard history is only available on Windows".into())
}

#[cfg(windows)]
fn watch(app: AppHandle, store: Arc<ClipboardStore>, stop: Arc<AtomicBool>) {
    use std::time::Duration;
    const POLL: Duration = Duration::from_millis(400);

    // Start from the current content: only copies made while the module is on are kept.
    let mut seen = reader::sequence();
    while !stop.load(Ordering::Relaxed) {
        thread::sleep(POLL);
        let current = reader::sequence();
        if current == seen {
            continue;
        }
        match reader::read_text() {
            Ok(text) => {
                seen = current;
                if let Some(text) = text
                    && !stop.load(Ordering::Relaxed)
                {
                    store.record(&app, &text);
                }
            }
            // Another app holds the clipboard: try again on the next tick.
            Err(e) => eprintln!("[clipboard] {e}"),
        }
    }
}

#[cfg(not(windows))]
fn watch(_: AppHandle, _: Arc<ClipboardStore>, _: Arc<AtomicBool>) {
    eprintln!("[clipboard] clipboard history is only available on Windows");
}

#[derive(Default)]
pub struct ClipboardModule {
    running: Mutex<Option<Arc<AtomicBool>>>,
    store: Arc<ClipboardStore>,
}

impl IslandModule for ClipboardModule {
    fn id(&self) -> &'static str {
        MODULE_ID
    }

    fn label(&self) -> &'static str {
        "Historique du presse-papier"
    }

    fn start(&self, app: &AppHandle) -> Result<(), String> {
        let mut running = lock(&self.running);
        if running.is_some() {
            return Ok(());
        }
        if app.try_state::<Arc<ClipboardStore>>().is_none() {
            app.manage(self.store.clone());
        }
        let stop = Arc::new(AtomicBool::new(false));
        let (handle, store, flag) = (app.clone(), self.store.clone(), stop.clone());
        thread::Builder::new()
            .name("clipboard".into())
            .spawn(move || watch(handle, store, flag))
            .map_err(|e| format!("cannot start the clipboard watcher: {e}"))?;
        *running = Some(stop);
        Ok(())
    }

    /// Switching off (or quitting) forgets the history.
    fn stop(&self) {
        if let Some(stop) = lock(&self.running).take() {
            stop.store(true, Ordering::Relaxed);
        }
        self.store.forget();
    }

    fn deactivate(&self, app: &AppHandle) -> Result<(), String> {
        self.store.clear(app);
        Ok(())
    }
}
