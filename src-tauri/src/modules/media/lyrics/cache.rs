//! Lyrics already looked up, kept on disk so a song is fetched once. Bounded in size;
//! "not found" answers are retried after a day (the database grows).

use super::Lyrics;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

const MAX_ENTRIES: usize = 400;
const RETRY_MISSING_AFTER_S: u64 = 24 * 60 * 60;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
struct Entry {
    lyrics: Lyrics,
    saved_at_s: u64,
}

#[derive(Debug, Default)]
pub struct LyricsCache {
    entries: HashMap<String, Entry>,
    /// None: memory only (tests, or no cache folder).
    path: Option<PathBuf>,
}

impl LyricsCache {
    /// A missing file starts empty; an unreadable one too (it is rewritten on the next save).
    pub fn load(path: Option<PathBuf>) -> Self {
        let entries = path
            .as_ref()
            .and_then(|p| fs::read_to_string(p).ok())
            .and_then(|text| {
                serde_json::from_str(&text)
                    .map_err(|e| eprintln!("[lyrics] cache ignored (unreadable): {e}"))
                    .ok()
            })
            .unwrap_or_default();
        Self { entries, path }
    }

    pub fn get(&self, key: &str, now_s: u64) -> Option<Lyrics> {
        let entry = self.entries.get(key)?;
        let stale = entry.lyrics == Lyrics::Missing && now_s.saturating_sub(entry.saved_at_s) > RETRY_MISSING_AFTER_S;
        (!stale).then(|| entry.lyrics.clone())
    }

    /// Stores the answer, drops the oldest entries beyond the limit, and saves.
    pub fn insert(&mut self, key: String, lyrics: Lyrics, now_s: u64) {
        self.entries.insert(key, Entry { lyrics, saved_at_s: now_s });
        while self.entries.len() > MAX_ENTRIES {
            let Some(oldest) = self.entries.iter().min_by_key(|(_, e)| e.saved_at_s).map(|(k, _)| k.clone()) else { break };
            self.entries.remove(&oldest);
        }
        self.save();
    }

    fn save(&self) {
        let Some(path) = &self.path else { return };
        let result = path
            .parent()
            .map_or(Ok(()), fs::create_dir_all)
            .and_then(|()| serde_json::to_string(&self.entries).map_err(std::io::Error::other))
            .and_then(|json| fs::write(path, json));
        if let Err(e) = result {
            eprintln!("[lyrics] cannot save the cache {}: {e}", path.display());
        }
    }

    #[cfg(test)]
    fn len(&self) -> usize {
        self.entries.len()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DAY: u64 = 24 * 60 * 60;

    #[test]
    fn keeps_found_lyrics_and_retries_missing_ones_after_a_day() {
        let mut cache = LyricsCache::load(None);
        cache.insert("a".into(), Lyrics::Instrumental, 0);
        cache.insert("b".into(), Lyrics::Missing, 0);
        assert_eq!(cache.get("a", 10 * DAY), Some(Lyrics::Instrumental));
        assert_eq!(cache.get("b", 100), Some(Lyrics::Missing));
        assert_eq!(cache.get("b", 2 * DAY), None);
    }

    #[test]
    fn drops_the_oldest_entries_beyond_the_limit() {
        let mut cache = LyricsCache::load(None);
        for i in 0..=MAX_ENTRIES as u64 {
            cache.insert(format!("k{i}"), Lyrics::Instrumental, i);
        }
        assert_eq!(cache.len(), MAX_ENTRIES);
        assert_eq!(cache.get("k0", 0), None);
        assert!(cache.get(&format!("k{MAX_ENTRIES}"), 0).is_some());
    }

    #[test]
    fn survives_a_restart_and_an_unreadable_file() {
        let path = std::env::temp_dir().join(format!("ipsodynamic-lyrics-test-{}.json", std::process::id()));
        let mut cache = LyricsCache::load(Some(path.clone()));
        cache.insert("a".into(), Lyrics::Plain { lines: vec!["x".into()] }, 5);
        assert_eq!(LyricsCache::load(Some(path.clone())).get("a", 5), Some(Lyrics::Plain { lines: vec!["x".into()] }));
        fs::write(&path, "not json").expect("write");
        assert_eq!(LyricsCache::load(Some(path.clone())).get("a", 5), None);
        let _ = fs::remove_file(path);
    }
}
