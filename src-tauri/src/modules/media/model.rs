//! Pure media model: what the island shows about the current player, and how raw
//! Windows values (100-ns ticks, status codes, app ids, thumbnails) become that.

use base64::Engine;
use serde::{Deserialize, Serialize};

/// Covers larger than this are skipped (the island shows a placeholder instead).
pub const MAX_ARTWORK_BYTES: usize = 512 * 1024;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum PlaybackStatus {
    Playing,
    Paused,
    Stopped,
}

/// Commands the UI may send. Anything else is rejected during deserialization.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum MediaAction {
    TogglePlayPause,
    Next,
    Previous,
    /// Jump to this position, in ms from the start of the track (`{"seek": 61000}`).
    Seek(u64),
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaState {
    pub app: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub status: PlaybackStatus,
    pub can_toggle: bool,
    pub can_next: bool,
    pub can_previous: bool,
    /// The player accepts a new position (a draggable progress bar).
    pub can_seek: bool,
    /// Position reported by the player at `position_at_ms` (the UI extrapolates while playing).
    pub position_ms: u64,
    pub duration_ms: u64,
    pub position_at_ms: u64,
    /// `data:image/...;base64,...` or None.
    pub artwork: Option<String>,
}

/// Raw `GlobalSystemMediaTransportControlsSessionPlaybackStatus` value → our status.
pub fn status_from_raw(raw: i32) -> PlaybackStatus {
    match raw {
        4 => PlaybackStatus::Playing,
        5 => PlaybackStatus::Paused,
        _ => PlaybackStatus::Stopped,
    }
}

/// MIME type of a cover: trusted only if it is an image type, otherwise sniffed from bytes.
pub fn image_mime(content_type: &str, bytes: &[u8]) -> Option<&'static str> {
    match content_type.to_ascii_lowercase().as_str() {
        "image/jpeg" | "image/jpg" => return Some("image/jpeg"),
        "image/png" => return Some("image/png"),
        "image/webp" => return Some("image/webp"),
        _ => {}
    }
    match bytes {
        [0xFF, 0xD8, 0xFF, ..] => Some("image/jpeg"),
        [0x89, b'P', b'N', b'G', ..] => Some("image/png"),
        [b'R', b'I', b'F', b'F', _, _, _, _, b'W', b'E', b'B', b'P', ..] => Some("image/webp"),
        _ => None,
    }
}

/// Encodes a cover as a data URL, or None if it is empty, too big or not an image.
pub fn artwork_data_url(content_type: &str, bytes: &[u8]) -> Option<String> {
    if bytes.is_empty() || bytes.len() > MAX_ARTWORK_BYTES {
        return None;
    }
    let mime = image_mime(content_type, bytes)?;
    Some(format!("data:{mime};base64,{}", base64::engine::general_purpose::STANDARD.encode(bytes)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_playback_status_codes() {
        assert_eq!(status_from_raw(4), PlaybackStatus::Playing);
        assert_eq!(status_from_raw(5), PlaybackStatus::Paused);
        assert_eq!(status_from_raw(0), PlaybackStatus::Stopped);
        assert_eq!(status_from_raw(2), PlaybackStatus::Stopped);
    }

    #[test]
    fn accepts_only_images_for_artwork() {
        assert_eq!(image_mime("", &[0xFF, 0xD8, 0xFF, 0xE0]), Some("image/jpeg"));
        assert_eq!(image_mime("application/octet-stream", b"\x89PNG\r\n"), Some("image/png"));
        assert_eq!(image_mime("IMAGE/PNG", b"x"), Some("image/png"));
        assert_eq!(image_mime("text/html", b"<html>"), None);
        assert_eq!(artwork_data_url("image/png", b"ab").as_deref(), Some("data:image/png;base64,YWI="));
        assert_eq!(artwork_data_url("image/png", &[]), None);
        assert_eq!(artwork_data_url("image/png", &vec![0; MAX_ARTWORK_BYTES + 1]), None);
    }

    #[test]
    fn actions_are_a_closed_set() {
        let parse = |s: &str| serde_json::from_str::<MediaAction>(s);
        assert_eq!(parse("\"togglePlayPause\"").unwrap(), MediaAction::TogglePlayPause);
        assert_eq!(parse("\"next\"").unwrap(), MediaAction::Next);
        assert_eq!(parse("{\"seek\":61000}").unwrap(), MediaAction::Seek(61000));
        assert!(parse("\"stop\"").is_err());
        assert!(parse("{\"seek\":-1}").is_err());
    }
}
