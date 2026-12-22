//! Pure media model: what the island shows about the current player, and how raw
//! Windows values (100-ns ticks, status codes, app ids, thumbnails) become that.

use base64::Engine;
use serde::{Deserialize, Serialize};

/// Covers larger than this are skipped (the island shows a placeholder instead).
pub const MAX_ARTWORK_BYTES: usize = 512 * 1024;
const TICKS_PER_MS: i64 = 10_000;
/// 100-ns ticks between 1601-01-01 (Windows epoch) and 1970-01-01 (Unix epoch).
const UNIX_EPOCH_IN_FILETIME_TICKS: i64 = 116_444_736_000_000_000;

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

/// `TimeSpan` (100-ns ticks) → milliseconds; negative values become 0.
pub fn ticks_to_ms(ticks: i64) -> u64 {
    u64::try_from(ticks / TICKS_PER_MS).unwrap_or(0)
}

/// `DateTime` (100-ns ticks since 1601) → Unix milliseconds; earlier dates become 0.
pub fn filetime_to_unix_ms(ticks: i64) -> u64 {
    ticks_to_ms(ticks.saturating_sub(UNIX_EPOCH_IN_FILETIME_TICKS))
}

/// Readable player name from an AppUserModelID such as
/// `SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify`, `Spotify.exe` or `MSEdge`.
pub fn app_label(app_id: &str) -> String {
    let name = app_id.rsplit('!').next().unwrap_or(app_id);
    let name = match name.len().checked_sub(4) {
        Some(cut) if name.is_char_boundary(cut) && name[cut..].eq_ignore_ascii_case(".exe") => &name[..cut],
        _ => name,
    };
    name.to_owned()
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
    fn converts_windows_times() {
        assert_eq!(ticks_to_ms(1_234 * TICKS_PER_MS), 1_234);
        assert_eq!(ticks_to_ms(-5), 0);
        // 2024-01-01T00:00:00Z
        assert_eq!(filetime_to_unix_ms(133_485_408_000_000_000), 1_704_067_200_000);
        assert_eq!(filetime_to_unix_ms(0), 0);
    }

    #[test]
    fn labels_players_from_their_app_ids() {
        assert_eq!(app_label("SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify"), "Spotify");
        assert_eq!(app_label("Spotify.exe"), "Spotify");
        assert_eq!(app_label("vlc.EXE"), "vlc");
        assert_eq!(app_label("MSEdge"), "MSEdge");
        assert_eq!(app_label(".exe"), "");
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
        assert!(parse("\"stop\"").is_err());
    }
}
