//! Media module: shows what Spotify, a browser or any player registered with Windows is
//! playing, and controls it (play/pause, next, previous). Read-only otherwise.

#[cfg(windows)]
mod gsmtc;
pub mod lyrics;
pub mod model;

use crate::core::config::AppConfig;
use crate::core::module::IslandModule;
use crate::core::preferences::schema::build::{choice, field, range};
use crate::core::preferences::schema::{FieldKind, Section};
use lyrics::LyricsService;
use serde_json::json;
use crate::core::sync::lock;
use model::{MediaAction, MediaState};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

pub const MODULE_ID: &str = "media";
pub const STATE_EVENT: &str = "media:state";
const POLL_INTERVAL: Duration = Duration::from_secs(1);
/// Setting key of the lyrics switch, and its default (on: the user turned it on).
const LYRICS_KEY: &str = "lyrics";
const LYRICS_DEFAULT: bool = true;
const LYRICS_CACHE_FILE: &str = "lyrics.json";

/// Whether lyrics may be looked up, from the saved media settings.
pub fn lyrics_enabled(config: &AppConfig) -> bool {
    config
        .module_setting(MODULE_ID)
        .and_then(|values| values.get(LYRICS_KEY))
        .and_then(serde_json::Value::as_bool)
        .unwrap_or(LYRICS_DEFAULT)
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
        if app.try_state::<Arc<LyricsService>>().is_none() {
            let cache = app.path().app_cache_dir().ok().map(|dir| dir.join(LYRICS_CACHE_FILE));
            app.manage(Arc::new(LyricsService::new(cache)));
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

    fn settings_section(&self) -> Option<Section> {
        let on = || json!(true);
        Some(Section {
            id: MODULE_ID.into(),
            label: "Musique".into(),
            icon: "music".into(),
            fields: vec![
                field(
                    "Lecteur",
                    "barStyle",
                    "Barre de progression",
                    choice(&[("glow", "Lueur"), ("wave", "Vague"), ("bars", "Barres"), ("segments", "Segments")]),
                    json!("glow"),
                )
                .help("Cliquez ou faites glisser la barre pour avancer ou reculer dans le morceau, si le lecteur le permet."),
                field("Lecteur", "outputSwitch", "Bouton de sortie audio", FieldKind::Toggle, json!(true))
                    .help("Passe d'une sortie à l'autre (haut-parleurs, casque) d'un clic. L'onglet Système doit être activé."),
                field("Lecteur", "backdrop", "Fond pochette", FieldKind::Toggle, json!(true))
                    .help("La pochette, floutée, teinte le fond de l'île ouverte pendant la lecture."),
                field("Lecteur", "backdropIntensity", "Intensité du fond", range(5.0, 70.0, 1.0, "%"), json!(30))
                    .when("backdrop", on()),
                field("Lecteur", "backdropSaturation", "Saturation du fond", range(50.0, 220.0, 5.0, "%"), json!(140))
                    .when("backdrop", on()),
                field("Paroles", LYRICS_KEY, "Paroles synchronisées", FieldKind::Toggle, json!(LYRICS_DEFAULT)).help(
                    "Cherchées sur LRCLIB (lrclib.net) : le titre, l'artiste et la durée du morceau y sont envoyés. Les paroles trouvées restent sur ce PC.",
                ),
                field(
                    "Paroles",
                    "lyricsLines",
                    "Affichage",
                    choice(&[("three", "Ligne en cours, précédente et suivante"), ("one", "Ligne en cours seule")]),
                    json!("three"),
                )
                .when(LYRICS_KEY, on()),
                field(
                    "Paroles",
                    "lyricsMotion",
                    "Changement de ligne",
                    choice(&[("scroll", "Défilement continu"), ("fade", "Fondu")]),
                    json!("scroll"),
                )
                .when(LYRICS_KEY, on()),
                field("Paroles", "lyricsOffset", "Décalage", range(-3000.0, 3000.0, 100.0, "ms"), json!(0))
                    .help("Positif : les paroles arrivent plus tôt. Négatif : plus tard.")
                    .when(LYRICS_KEY, on()),
                field("Paroles", "lyricsPlain", "Paroles non synchronisées", FieldKind::Toggle, json!(true))
                    .help("Afficher le texte seul quand aucune version synchronisée n'existe.")
                    .when(LYRICS_KEY, on()),
                field("Paroles", "lyricsSearchLink", "Bouton « Chercher sur Genius »", FieldKind::Toggle, json!(true))
                    .help("Quand rien n'est trouvé, ouvre la recherche Genius dans le navigateur.")
                    .when(LYRICS_KEY, on()),
            ],
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lyrics_follow_the_saved_switch_and_default_to_on() {
        let config = AppConfig::default();
        assert!(lyrics_enabled(&config));
        assert!(!lyrics_enabled(&config.with_module_setting(MODULE_ID, json!({ "lyrics": false }))));
    }

    #[test]
    fn the_settings_section_is_valid() {
        let section = MediaModule::default().settings_section().expect("a section");
        assert_eq!(section.id, MODULE_ID);
        for f in &section.fields {
            assert_eq!(f.validate(&f.default).as_ref(), Ok(&f.default), "{}", f.key);
        }
    }
}
