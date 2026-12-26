//! Windows "System Media Transport Controls": the API behind the volume-flyout media card.
//! Every call here may block, so it only runs on the media worker thread.

use super::model::{self, MediaAction, MediaState};
use crate::core::apps::app_label;
use crate::core::clock::{filetime_to_unix_ms, ms_to_ticks, ticks_to_ms};
use windows::Media::Control::{
    GlobalSystemMediaTransportControlsSession as Session,
    GlobalSystemMediaTransportControlsSessionManager as SessionManager,
    GlobalSystemMediaTransportControlsSessionMediaProperties as MediaProperties,
};
use windows::Storage::Streams::DataReader;
use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

/// Track identity used to avoid re-reading the same cover every second.
type TrackKey = (String, String, String, String);

#[derive(Default)]
pub struct ArtworkCache {
    key: Option<TrackKey>,
    artwork: Option<String>,
}

pub struct Media {
    manager: SessionManager,
}

fn err(e: windows::core::Error) -> String {
    e.message().to_string()
}

fn read_artwork(props: &MediaProperties) -> Option<String> {
    let stream = props.Thumbnail().ok()?.OpenReadAsync().ok()?.join().ok()?;
    let size = usize::try_from(stream.Size().ok()?).ok()?;
    if size == 0 || size > model::MAX_ARTWORK_BYTES {
        return None;
    }
    let content_type = stream.ContentType().map(|t| t.to_string()).unwrap_or_default();
    let reader = DataReader::CreateDataReader(&stream.GetInputStreamAt(0).ok()?).ok()?;
    let loaded = reader.LoadAsync(size as u32).ok()?.join().ok()? as usize;
    let mut bytes = vec![0u8; loaded];
    reader.ReadBytes(&mut bytes).ok()?;
    model::artwork_data_url(&content_type, &bytes)
}

fn current_session(manager: &SessionManager) -> Option<Session> {
    manager.GetCurrentSession().ok()
}

impl Media {
    pub fn connect() -> Result<Self, String> {
        // The worker thread joins the multithreaded apartment; failure only means it already did.
        let _ = unsafe { RoInitialize(RO_INIT_MULTITHREADED) };
        let manager = SessionManager::RequestAsync().map_err(err)?.join().map_err(err)?;
        Ok(Self { manager })
    }

    /// Snapshot of the player Windows considers current, or None if nothing plays.
    pub fn read(&self, cache: &mut ArtworkCache) -> Option<MediaState> {
        let session = current_session(&self.manager)?;
        let props = session.TryGetMediaPropertiesAsync().ok()?.join().ok()?;
        let info = session.GetPlaybackInfo().ok()?;
        let controls = info.Controls().ok()?;
        let timeline = session.GetTimelineProperties().ok()?;
        let text = |r: windows::core::Result<windows::core::HSTRING>| r.map(|s| s.to_string()).unwrap_or_default();

        let app = app_label(&text(session.SourceAppUserModelId()));
        let (title, artist, album) = (text(props.Title()), text(props.Artist()), text(props.AlbumTitle()));
        if title.is_empty() {
            return None;
        }
        let key = (app.clone(), title.clone(), artist.clone(), album.clone());
        if cache.key.as_ref() != Some(&key) {
            cache.artwork = read_artwork(&props);
            cache.key = Some(key);
        }
        let duration = timeline.EndTime().map(|t| t.Duration).unwrap_or(0) - timeline.StartTime().map(|t| t.Duration).unwrap_or(0);
        Some(MediaState {
            app,
            title,
            artist,
            album,
            status: model::status_from_raw(info.PlaybackStatus().map(|s| s.0).unwrap_or(0)),
            can_toggle: controls.IsPlayPauseToggleEnabled().unwrap_or(false),
            can_next: controls.IsNextEnabled().unwrap_or(false),
            can_previous: controls.IsPreviousEnabled().unwrap_or(false),
            can_seek: controls.IsPlaybackPositionEnabled().unwrap_or(false) && duration > 0,
            position_ms: ticks_to_ms(timeline.Position().map(|t| t.Duration).unwrap_or(0)),
            duration_ms: ticks_to_ms(duration),
            position_at_ms: filetime_to_unix_ms(timeline.LastUpdatedTime().map(|t| t.UniversalTime).unwrap_or(0)),
            artwork: cache.artwork.clone(),
        })
    }

    pub fn perform(&self, action: MediaAction) -> Result<(), String> {
        let session = current_session(&self.manager).ok_or("no media session")?;
        let operation = match action {
            MediaAction::TogglePlayPause => session.TryTogglePlayPauseAsync(),
            MediaAction::Next => session.TrySkipNextAsync(),
            MediaAction::Previous => session.TrySkipPreviousAsync(),
            MediaAction::Seek(ms) => {
                // Positions are on the player's timeline, which may not start at zero.
                let start = session.GetTimelineProperties().and_then(|t| t.StartTime()).map(|t| t.Duration).unwrap_or(0);
                session.TryChangePlaybackPositionAsync(start.saturating_add(ms_to_ticks(ms)))
            }
        };
        match operation.map_err(err)?.join().map_err(err)? {
            true => Ok(()),
            false => Err(format!("the player refused {action:?}")),
        }
    }
}
