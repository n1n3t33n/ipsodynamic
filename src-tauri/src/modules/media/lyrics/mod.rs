//! Lyrics of the track playing, from LRCLIB, cached on disk. Part of the media module;
//! turned on or off by its "lyrics" setting.

mod cache;
pub mod lrc;
mod lrclib;
mod query;

use crate::core::sync::lock;
use cache::LyricsCache;
use lrc::LyricLine;
use query::TrackQuery;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

/// What was found for a track. Mirrored by `src/modules/lyrics/types.ts`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Lyrics {
    Synced { lines: Vec<LyricLine> },
    Plain { lines: Vec<String> },
    Instrumental,
    Missing,
}

pub struct LyricsService {
    agent: ureq::Agent,
    cache: Mutex<LyricsCache>,
}

impl LyricsService {
    pub fn new(cache_path: Option<PathBuf>) -> Self {
        Self { agent: lrclib::agent(), cache: Mutex::new(LyricsCache::load(cache_path)) }
    }

    /// Blocking (network): call it off the main thread. The cache lock is not held while
    /// fetching, so a slow answer never blocks another lookup.
    pub fn lookup(&self, title: &str, artist: &str, duration_ms: u64) -> Result<Lyrics, String> {
        let Some(query) = TrackQuery::new(title, artist, duration_ms) else { return Ok(Lyrics::Missing) };
        let key = query.key();
        let now = now_s();
        if let Some(hit) = lock(&self.cache).get(&key, now) {
            return Ok(hit);
        }
        let lyrics = lrclib::fetch(&self.agent, &query)?;
        lock(&self.cache).insert(key, lyrics.clone(), now);
        Ok(lyrics)
    }
}

/// Genius search page for the track: a link opened in the browser, nothing is read from it
/// (Genius has no synced lyrics and no lyrics API).
const SEARCH_PAGE: &str = "https://genius.com/search";

pub fn search_page_url(title: &str, artist: &str) -> Option<String> {
    let query = TrackQuery::new(title, artist, 0)?;
    let terms = [query.artist.as_str(), query.track.as_str()].join(" ");
    tauri::Url::parse_with_params(SEARCH_PAGE, &[("q", terms.trim())]).ok().map(String::from)
}

fn now_s() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn serializes_for_the_ui() {
        let synced = Lyrics::Synced { lines: vec![LyricLine { time_ms: 1200, text: "hi".into() }] };
        assert_eq!(serde_json::to_value(synced).ok(), Some(json!({"kind": "synced", "lines": [{"timeMs": 1200, "text": "hi"}]})));
        assert_eq!(serde_json::to_value(Lyrics::Missing).ok(), Some(json!({"kind": "missing"})));
    }

    #[test]
    fn builds_an_encoded_genius_search_link() {
        assert_eq!(
            search_page_url("Band - Song & Co (Official Video)", "").as_deref(),
            Some("https://genius.com/search?q=Band+Song+%26+Co")
        );
        assert_eq!(search_page_url(" ", "x"), None);
    }

    #[test]
    fn an_empty_title_needs_no_request() {
        assert_eq!(LyricsService::new(None).lookup("  ", "", 0), Ok(Lyrics::Missing));
    }
}
