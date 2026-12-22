//! Media module: shows what Spotify, a browser or any player registered with Windows is
//! playing, and controls it (play/pause, next, previous). Read-only otherwise.

#[cfg(windows)]
mod gsmtc;
pub mod model;

use crate::core::module::IslandModule;
use model::{MediaAction, MediaState};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

pub const MODULE_ID: &str = "media";
pub const STATE_EVENT: &str = "media:state";
const POLL_INTERVAL: Duration = Duration::from_secs(1);

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// Shared with the commands: how to reach the worker, and the last state it saw.
#[derive(Default)]
pub struct MediaRemote {
    sender: Mutex<Option<Sender<MediaAction>>>,
    last: Mutex<Option<MediaState>>,
}

impl MediaRemote {
    pub fn state(&self) -> Option<MediaState> {
        lock(&self.last).clone()
    }

    pub fn send(&self, action: MediaAction) -> Result<(), String> {
        let sender = lock(&self.sender);
        let sender = sender.as_ref().ok_or("the media module is off")?;
        sender.send(action).map_err(|_| "the media worker stopped".to_owned())
    }

    /// Stores and emits the new state only when it changed.
    fn publish(&self, app: &AppHandle, next: Option<MediaState>) {
        let mut last = lock(&self.last);
        if *last == next {
            return;
        }
        if let Err(e) = app.emit(STATE_EVENT, &next) {
            eprintln!("[media] cannot notify the UI: {e}");
        }
        *last = next;
    }
}

#[derive(Default)]
pub struct MediaModule {
    running: Mutex<Option<Arc<AtomicBool>>>,
    remote: Arc<MediaRemote>,
}

#[cfg(windows)]
fn run_worker(app: AppHandle, remote: Arc<MediaRemote>, actions: mpsc::Receiver<MediaAction>, stop: Arc<AtomicBool>) {
    let media = match gsmtc::Media::connect() {
        Ok(media) => media,
        Err(e) => {
            eprintln!("[media] media controls unavailable: {e}");
            return;
        }
    };
    let mut cache = gsmtc::ArtworkCache::default();
    while !stop.load(Ordering::Relaxed) {
        match actions.recv_timeout(POLL_INTERVAL) {
            Ok(action) => {
                if let Err(e) = media.perform(action) {
                    eprintln!("[media] {action:?} failed: {e}");
                }
            }
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return,
        }
        if !stop.load(Ordering::Relaxed) {
            remote.publish(&app, media.read(&mut cache));
        }
    }
}

#[cfg(not(windows))]
fn run_worker(_: AppHandle, _: Arc<MediaRemote>, _: mpsc::Receiver<MediaAction>, _: Arc<AtomicBool>) {
    eprintln!("[media] media controls are only available on Windows");
}

impl IslandModule for MediaModule {
    fn id(&self) -> &'static str {
        MODULE_ID
    }

    fn label(&self) -> &'static str {
        "Lecture en cours"
    }

    fn start(&self, app: &AppHandle) -> Result<(), String> {
        let mut running = lock(&self.running);
        if running.is_some() {
            return Ok(());
        }
        if app.try_state::<Arc<MediaRemote>>().is_none() {
            app.manage(self.remote.clone());
        }
        let (sender, actions) = mpsc::channel();
        *lock(&self.remote.sender) = Some(sender);
        let stop = Arc::new(AtomicBool::new(false));
        let (handle, remote, flag) = (app.clone(), self.remote.clone(), stop.clone());
        thread::Builder::new()
            .name("media".into())
            .spawn(move || run_worker(handle, remote, actions, flag))
            .map_err(|e| format!("cannot start the media worker: {e}"))?;
        *running = Some(stop);
        Ok(())
    }

    fn stop(&self) {
        if let Some(stop) = lock(&self.running).take() {
            stop.store(true, Ordering::Relaxed);
        }
        lock(&self.remote.sender).take();
    }

    fn deactivate(&self, app: &AppHandle) -> Result<(), String> {
        self.remote.publish(app, None);
        Ok(())
    }
}
