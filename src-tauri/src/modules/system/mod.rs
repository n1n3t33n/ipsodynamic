//! System module: volume, screen brightness, battery and network, plus an island OSD when the
//! volume or brightness changes. While the system tab is open (`watch`), it also measures the
//! processor, memory, network traffic and output level, and serves the per-app volume mixer.

#[cfg(windows)]
mod audio;
#[cfg(windows)]
mod brightness;
pub mod metrics;
#[cfg(windows)]
mod mixer;
pub mod model;
#[cfg(windows)]
mod outputs;
#[cfg(windows)]
mod power;
mod privacy;
#[cfg(windows)]
mod stats;
#[cfg(windows)]
mod wifi;

use crate::core::module::IslandModule;
use crate::core::preferences::schema::build::{choice, field, range};
use crate::core::preferences::schema::{FieldKind, Section};
use serde_json::json;
use crate::core::sync::lock;
use model::{AppAudio, OutputDevice, SystemAction, SystemState};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::mpsc::{self, Sender};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

pub const MODULE_ID: &str = "system";
pub const STATE_EVENT: &str = "system:state";
pub const OSD_EVENT: &str = "system:osd";
/// Output level 0–100, sent only while the system tab is open.
pub const PEAK_EVENT: &str = "system:peak";
/// The mixer answers within this delay or reports an error.
const MIXER_TIMEOUT: Duration = Duration::from_secs(2);

/// Work for the worker thread, which owns every COM object.
pub enum Request {
    Action(SystemAction),
    /// The bool asks for the programs' icons too.
    Mixer(Sender<Result<Vec<AppAudio>, String>>, bool),
    Outputs(Sender<Result<Vec<OutputDevice>, String>>),
}

/// Shared with the commands: how to reach the worker, and the last state it saw.
#[derive(Default)]
pub struct SystemRemote {
    sender: Mutex<Option<Sender<Request>>>,
    last: Mutex<SystemState>,
    /// Open system tabs: the detailed measures run only while this is above zero.
    watchers: AtomicUsize,
}

impl SystemRemote {
    pub fn state(&self) -> SystemState {
        lock(&self.last).clone()
    }

    fn request(&self, request: Request) -> Result<(), String> {
        let sender = lock(&self.sender);
        let sender = sender.as_ref().ok_or("the system module is off")?;
        sender.send(request).map_err(|_| "the system worker stopped".to_owned())
    }

    pub fn send(&self, action: SystemAction) -> Result<(), String> {
        self.request(Request::Action(action))
    }

    pub fn mixer(&self, with_icons: bool) -> Result<Vec<AppAudio>, String> {
        let (reply, answer) = mpsc::channel();
        self.request(Request::Mixer(reply, with_icons))?;
        answer.recv_timeout(MIXER_TIMEOUT).map_err(|_| "the mixer did not answer".to_owned())?
    }

    pub fn outputs(&self) -> Result<Vec<OutputDevice>, String> {
        let (reply, answer) = mpsc::channel();
        self.request(Request::Outputs(reply))?;
        answer.recv_timeout(MIXER_TIMEOUT).map_err(|_| "the audio outputs did not answer".to_owned())?
    }

    /// The system tab opened (true) or closed (false).
    pub fn watch(&self, watching: bool) {
        if watching {
            self.watchers.fetch_add(1, Ordering::Relaxed);
        } else {
            // Never below zero, even if a close arrives twice.
            let _ = self.watchers.try_update(Ordering::Relaxed, Ordering::Relaxed, |n| n.checked_sub(1));
        }
    }

    fn watched(&self) -> bool {
        self.watchers.load(Ordering::Relaxed) > 0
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
    use std::time::Instant;
    use windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED};
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_CAPITAL, VK_NUMLOCK};

    /// A lock key is on when the low bit of its state is set.
    fn lock_on(key: i32) -> bool {
        unsafe { GetKeyState(key) & 1 != 0 }
    }

    /// Volume is read every tick so the OSD feels immediate; the level meter ticks faster.
    const TICK: Duration = Duration::from_millis(150);
    const WATCHED_TICK: Duration = Duration::from_millis(70);
    const BRIGHTNESS_EVERY: Duration = Duration::from_millis(600);
    /// Re-open the audio device regularly to follow headphones / output switches.
    const AUDIO_REOPEN_EVERY: Duration = Duration::from_secs(3);
    const STATS_EVERY: Duration = Duration::from_secs(1);
    /// Battery every second: plugging the charger must show at once.
    const BATTERY_EVERY: Duration = Duration::from_secs(1);
    const PRIVACY_EVERY: Duration = Duration::from_secs(1);
    const SLOW_EVERY: Duration = Duration::from_secs(15);
    const HEALTH_EVERY: Duration = Duration::from_secs(600);

    struct Devices {
        audio: Option<audio::Audio>,
        wmi: Option<brightness::RootWmi>,
        mixer: mixer::Mixer,
    }

    fn perform(devices: &mut Devices, action: SystemAction) -> Result<(), String> {
        let audio = || devices.audio.as_ref().ok_or("no audio output");
        match action {
            SystemAction::SetVolume { percent } => audio()?.set_percent(percent),
            SystemAction::StepVolume { delta } => {
                let current = audio()?.read().ok_or("volume unknown")?.percent;
                audio()?.set_percent(model::stepped_percent(current, delta))
            }
            SystemAction::ToggleMute => audio()?.toggle_mute(),
            SystemAction::SetBrightness { percent } => devices.wmi.as_ref().ok_or("brightness unavailable")?.set_brightness(percent),
            SystemAction::SetAppVolume { id, percent } => devices.mixer.set_percent(&id, percent),
            SystemAction::ToggleAppMute { id } => devices.mixer.toggle_mute(&id),
            SystemAction::SetOutput { id } => {
                outputs::set_default(&id)?;
                // Follow the new output right away (volume, meter, mixer).
                devices.audio = audio::Audio::open().ok();
                Ok(())
            }
        }
    }

    /// True when `every` passed since `last` (and moves `last`).
    fn due(last: &mut Option<Instant>, every: Duration, now: Instant) -> bool {
        if last.is_some_and(|at| now.duration_since(at) < every) {
            return false;
        }
        *last = Some(now);
        true
    }

    #[derive(Default)]
    struct Clock {
        brightness: Option<Instant>,
        audio: Option<Instant>,
        stats: Option<Instant>,
        battery: Option<Instant>,
        privacy: Option<Instant>,
        slow: Option<Instant>,
        health: Option<Instant>,
    }

    pub fn run(app: AppHandle, remote: Arc<SystemRemote>, requests: Receiver<Request>, stop: Arc<AtomicBool>) {
        // Multithreaded apartment for Core Audio and WMI; failure means it was already set.
        let _ = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };
        let wmi = brightness::RootWmi::open().map_err(|e| eprintln!("[system] WMI unavailable: {e}")).ok();
        let mut devices = Devices { audio: None, wmi, mixer: mixer::Mixer::default() };
        let wifi = wifi::WifiClient::open();
        let mut sampler = stats::StatsSampler::default();
        let (mut state, mut clock, mut health, mut last_peak) = (SystemState::default(), Clock::default(), None, None);

        while !stop.load(Ordering::Relaxed) {
            let watched = remote.watched();
            match requests.recv_timeout(if watched { WATCHED_TICK } else { TICK }) {
                Ok(Request::Action(action)) => {
                    let label = format!("{action:?}");
                    if let Err(e) = perform(&mut devices, action) {
                        eprintln!("[system] {label} failed: {e}");
                    }
                }
                Ok(Request::Mixer(reply, with_icons)) => {
                    let _ = reply.send(devices.mixer.apps(with_icons));
                }
                Ok(Request::Outputs(reply)) => {
                    let _ = reply.send(outputs::list());
                }
                Err(RecvTimeoutError::Timeout) => {}
                Err(RecvTimeoutError::Disconnected) => return,
            }
            let now = Instant::now();
            if devices.audio.is_none() | due(&mut clock.audio, AUDIO_REOPEN_EVERY, now) {
                devices.audio = audio::Audio::open().ok();
            }
            state.volume = devices.audio.as_ref().and_then(audio::Audio::read);
            state.caps_lock = lock_on(i32::from(VK_CAPITAL.0));
            state.num_lock = lock_on(i32::from(VK_NUMLOCK.0));
            if due(&mut clock.brightness, BRIGHTNESS_EVERY, now) {
                state.brightness = devices.wmi.as_ref().and_then(brightness::RootWmi::brightness);
            }
            if due(&mut clock.health, HEALTH_EVERY, now) {
                health = devices.wmi.as_ref().and_then(brightness::RootWmi::battery_health);
            }
            if due(&mut clock.slow, SLOW_EVERY, now) {
                state.wifi = wifi.as_ref().and_then(wifi::WifiClient::read);
            }
            if due(&mut clock.privacy, PRIVACY_EVERY, now) {
                state.camera = privacy::current_users(privacy::Capability::Camera);
                state.microphone = privacy::current_users(privacy::Capability::Microphone);
            }
            if due(&mut clock.battery, BATTERY_EVERY, now) {
                state.battery = power::read().map(|b| model::Battery { health, ..b });
            }
            if watched {
                if due(&mut clock.stats, STATS_EVERY, now) {
                    state.stats = sampler.sample();
                }
                let peak = devices.audio.as_ref().and_then(audio::Audio::peak);
                if peak != last_peak && let Some(level) = peak {
                    let _ = app.emit(PEAK_EVENT, level);
                }
                last_peak = peak;
            } else if state.stats.is_some() {
                // Closed tab: stop measuring, and restart the rates from scratch next time.
                (state.stats, clock.stats, last_peak) = (None, None, None);
                sampler.reset();
            }
            if !stop.load(Ordering::Relaxed) {
                remote.publish(&app, state.clone());
            }
        }
    }
}

#[cfg(windows)]
use worker::run as run_worker;

#[cfg(not(windows))]
fn run_worker(_: AppHandle, _: Arc<SystemRemote>, _: mpsc::Receiver<Request>, _: Arc<AtomicBool>) {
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
        "Système (volume, luminosité, batterie, réseau)"
    }

    fn start(&self, app: &AppHandle) -> Result<(), String> {
        let mut running = lock(&self.running);
        if running.is_some() {
            return Ok(());
        }
        if app.try_state::<Arc<SystemRemote>>().is_none() {
            app.manage(self.remote.clone());
        }
        let (sender, requests) = mpsc::channel();
        *lock(&self.remote.sender) = Some(sender);
        let stop = Arc::new(AtomicBool::new(false));
        let (handle, remote, flag) = (app.clone(), self.remote.clone(), stop.clone());
        thread::Builder::new()
            .name("system".into())
            .spawn(move || run_worker(handle, remote, requests, flag))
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

    fn settings_section(&self) -> Option<Section> {
        let toggle = |group: &str, key: &str, label: &str| field(group, key, label, FieldKind::Toggle, json!(true));
        Some(Section {
            id: MODULE_ID.into(),
            label: "Système".into(),
            icon: "gauge".into(),
            fields: vec![
                toggle("Commandes", "showBrightness", "Curseur de luminosité")
                    .help("Écran intégré des portables ; absent sur un écran externe."),
                toggle("Commandes", "showOutputs", "Choix de la sortie audio")
                    .help("Une vue Sorties pour passer des haut-parleurs au casque en un clic."),
                toggle("Commandes", "showPeak", "Niveau de sortie audio")
                    .help("Un vumètre à côté des onglets Matériel / Mixeur. Il lit le niveau, jamais le son."),
                toggle("Mesures", "showCpu", "Processeur"),
                toggle("Mesures", "showMemory", "Mémoire"),
                toggle("Mesures", "showBattery", "Batterie et sa santé"),
                toggle("Mesures", "showNetwork", "Réseau et débit"),
                field("Mesures", "rateUnit", "Unité du débit", choice(&[("bytes", "Octets (Mo/s)"), ("bits", "Bits (Mb/s)")]), json!("bytes"))
                    .when("showNetwork", json!(true)),
                toggle("Alertes", "alertCharging", "Chargeur branché ou débranché")
                    .help("L'île fermée l'annonce un instant, avec le niveau de la batterie."),
                toggle("Alertes", "alertLowBattery", "Batterie faible"),
                field("Alertes", "lowBatteryAt", "Seuil de batterie faible", range(5.0, 30.0, 5.0, "%"), json!(20))
                    .when("alertLowBattery", json!(true)),
                toggle("Alertes", "alertPrivacy", "Caméra ou micro qui s'allume")
                    .help("Le nom de l'app qui commence à filmer ou à écouter, un instant sur l'île."),
                toggle("Alertes", "alertCapsLock", "Verrouillage des majuscules"),
                toggle("Mixeur", "showMixer", "Mixeur par application")
                    .help("Le volume de chaque app qui joue du son, comme le mélangeur de Windows."),
                toggle("Mixeur", "mixerSilent", "Afficher les apps silencieuses").when("showMixer", json!(true)),
                field("Mixeur", "mixerIcons", "Utiliser les vraies icônes", FieldKind::Toggle, json!(false))
                    .help("Lues une fois dans chaque programme ; sinon, son initiale.")
                    .when("showMixer", json!(true)),
            ],
        })
    }
}

/// Reads this machine's measures without changing anything:
/// `cargo test live_system_readings -- --ignored --nocapture`.
#[cfg(all(test, windows))]
mod live {
    use super::*;
    use windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED};

    #[test]
    #[ignore = "reads the real devices of this machine"]
    fn live_system_readings() {
        let _ = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };
        let mut sampler = stats::StatsSampler::default();
        let _ = sampler.sample();
        thread::sleep(Duration::from_millis(800));
        println!("stats: {:?}", sampler.sample());
        let wmi = brightness::RootWmi::open();
        println!("brightness: {:?}", wmi.as_ref().ok().and_then(|w| w.brightness()));
        println!("battery: {:?} health {:?}", power::read(), wmi.as_ref().ok().and_then(|w| w.battery_health()));
        let audio = audio::Audio::open();
        println!("volume: {:?} peak {:?}", audio.as_ref().ok().and_then(|a| a.read()), audio.as_ref().ok().and_then(|a| a.peak()));
        let apps = mixer::Mixer::default().apps(true);
        println!("mixer: {:?}", apps.as_ref().map(|list| list.iter().map(|a| (a.name.clone(), a.icon.as_ref().map(String::len))).collect::<Vec<_>>()));
        println!("outputs: {:?}", outputs::list());
        println!("camera: {:?}", privacy::current_users(privacy::Capability::Camera));
        println!("microphone: {:?}", privacy::current_users(privacy::Capability::Microphone));
    }
}
