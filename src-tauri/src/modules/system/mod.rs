//! System module: volume, screen brightness, battery and Wi-Fi, plus an island OSD when
//! the volume or brightness changes. Only the volume can be changed from the island.

#[cfg(windows)]
mod audio;
#[cfg(windows)]
mod brightness;
pub mod model;
#[cfg(windows)]
mod power;
#[cfg(windows)]
mod wifi;

use crate::core::module::IslandModule;
use crate::core::sync::lock;
use model::{SystemAction, SystemState};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, Sender};
use std::sync::{Arc, Mutex};
use std::thread;
use tauri::{AppHandle, Emitter, Manager};

pub const MODULE_ID: &str = "system";
pub const STATE_EVENT: &str = "system:state";
pub const OSD_EVENT: &str = "system:osd";


/// Shared with the commands: how to reach the worker, and the last state it saw.
#[derive(Default)]
pub struct SystemRemote {
    sender: Mutex<Option<Sender<SystemAction>>>,
    last: Mutex<SystemState>,
}

impl SystemRemote {
    pub fn state(&self) -> SystemState {
        lock(&self.last).clone()
    }

    pub fn send(&self, action: SystemAction) -> Result<(), String> {
        let sender = lock(&self.sender);
        let sender = sender.as_ref().ok_or("the system module is off")?;
        sender.send(action).map_err(|_| "the system worker stopped".to_owned())
    }

    /// Stores and emits a changed state, plus an OSD when volume/brightness moved.
    fn publish(&self, app: &AppHandle, next: SystemState) {
        let mut last = lock(&self.last);
        if *last == next {
            return;
        }
        if let Some(osd) = model::osd_for(&last, &next)
            && let Err(e) = app.emit(OSD_EVENT, osd)
        {
            eprintln!("[system] cannot send OSD: {e}");
        }
        if let Err(e) = app.emit(STATE_EVENT, &next) {
            eprintln!("[system] cannot notify the UI: {e}");
        }
        *last = next;
    }
}

#[cfg(windows)]
mod worker {
    use super::*;
    use std::sync::mpsc::{Receiver, RecvTimeoutError};
    use std::time::Duration;
    use windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED};

    /// Volume is read every tick so the OSD feels immediate.
    const TICK: Duration = Duration::from_millis(150);
    const BRIGHTNESS_EVERY: u32 = 4;
    /// Re-open the audio device regularly to follow headphones / output switches.
    const AUDIO_REOPEN_EVERY: u32 = 20;
    const SLOW_EVERY: u32 = 100;

    fn perform(audio: Option<&audio::Audio>, action: SystemAction) -> Result<(), String> {
        let audio = audio.ok_or("no audio output")?;
        match action {
            SystemAction::SetVolume { percent } => audio.set_percent(percent),
            SystemAction::StepVolume { delta } => {
                let current = audio.read().ok_or("volume unknown")?.percent;
                audio.set_percent(model::stepped_percent(current, delta))
            }
            SystemAction::ToggleMute => audio.toggle_mute(),
        }
    }

    pub fn run(app: AppHandle, remote: Arc<SystemRemote>, actions: Receiver<SystemAction>, stop: Arc<AtomicBool>) {
        // Multithreaded apartment for Core Audio and WMI; failure means it was already set.
        let _ = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };
        let brightness = brightness::Brightness::open()
            .map_err(|e| eprintln!("[system] brightness unavailable: {e}"))
            .ok();
        let wifi = wifi::WifiClient::open();
        let mut audio = audio::Audio::open().ok();
        let mut state = SystemState::default();
        let mut tick = 0u32;

        while !stop.load(Ordering::Relaxed) {
            match actions.recv_timeout(TICK) {
                Ok(action) => {
                    if let Err(e) = perform(audio.as_ref(), action) {
                        eprintln!("[system] {action:?} failed: {e}");
                    }
                }
                Err(RecvTimeoutError::Timeout) => {}
                Err(RecvTimeoutError::Disconnected) => return,
            }
            if tick.is_multiple_of(AUDIO_REOPEN_EVERY) || audio.is_none() {
                audio = audio::Audio::open().ok();
            }
            state.volume = audio.as_ref().and_then(audio::Audio::read);
            if tick.is_multiple_of(BRIGHTNESS_EVERY) {
                state.brightness = brightness.as_ref().and_then(brightness::Brightness::read);
            }
            if tick.is_multiple_of(SLOW_EVERY) {
                state.battery = power::read();
                state.wifi = wifi.as_ref().and_then(wifi::WifiClient::read);
            }
            if !stop.load(Ordering::Relaxed) {
                remote.publish(&app, state.clone());
            }
            tick = tick.wrapping_add(1);
        }
    }
}

#[cfg(windows)]
use worker::run as run_worker;

#[cfg(not(windows))]
fn run_worker(_: AppHandle, _: Arc<SystemRemote>, _: mpsc::Receiver<SystemAction>, _: Arc<AtomicBool>) {
    eprintln!("[system] system status is only available on Windows");
}

#[derive(Default)]
pub struct SystemModule {
    running: Mutex<Option<Arc<AtomicBool>>>,
    remote: Arc<SystemRemote>,
}

impl IslandModule for SystemModule {
    fn id(&self) -> &'static str {
        MODULE_ID
    }

    fn label(&self) -> &'static str {
        "Système (volume, luminosité, batterie)"
    }

    fn start(&self, app: &AppHandle) -> Result<(), String> {
        let mut running = lock(&self.running);
        if running.is_some() {
            return Ok(());
        }
        if app.try_state::<Arc<SystemRemote>>().is_none() {
            app.manage(self.remote.clone());
        }
        let (sender, actions) = mpsc::channel();
        *lock(&self.remote.sender) = Some(sender);
        let stop = Arc::new(AtomicBool::new(false));
        let (handle, remote, flag) = (app.clone(), self.remote.clone(), stop.clone());
        thread::Builder::new()
            .name("system".into())
            .spawn(move || run_worker(handle, remote, actions, flag))
            .map_err(|e| format!("cannot start the system worker: {e}"))?;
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
        self.remote.publish(app, SystemState::default());
        Ok(())
    }
}
