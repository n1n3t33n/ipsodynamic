//! Turns what a player reports into a lyrics search. Browsers often send video titles
//! ("Artist - Song (Official Video)") and channel names ("Artist - Topic", "ArtistVEVO").

/// Words that mark a bracketed part of a title as packaging, not as part of the song name.
const NOISE: [&str; 12] = ["official", "officiel", "video", "vidéo", "audio", "lyric", "paroles", "visualizer", "hd", "4k", "mv", "clip"];

/// Shorter tracks are jingles or unknown lengths: their duration would mislead the search.
const MIN_DURATION_MS: u64 = 10_000;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct TrackQuery {
    pub track: String,
    pub artist: String,
    /// Whole seconds; None when the player does not know the length.
    pub duration_s: Option<u64>,
}

impl TrackQuery {
    /// None when there is no title to search for.
    pub fn new(title: &str, artist: &str, duration_ms: u64) -> Option<Self> {
        let mut track = clean_title(title);
        let mut artist = clean_artist(artist);
        if let Some((left, right)) = track.split_once(" - ") {
            let left_is_artist = artist.is_empty() || left.trim().eq_ignore_ascii_case(&artist);
            if left_is_artist && !right.trim().is_empty() {
                if artist.is_empty() {
                    artist = left.trim().to_owned();
                }
                track = right.trim().to_owned();
            }
        }
        let track = if track.is_empty() { title.trim().to_owned() } else { track };
        if track.is_empty() {
            return None;
        }
        let duration_s = (duration_ms >= MIN_DURATION_MS).then(|| (duration_ms + 500) / 1000);
        Some(Self { track, artist, duration_s })
    }

    /// Cache key: same song, same lyrics, whatever the player.
    pub fn key(&self) -> String {
        format!("{}::{}", self.track.to_lowercase(), self.artist.to_lowercase())
    }
}

fn clean_title(title: &str) -> String {
    let mut text = without_brackets(title, |inner| {
        let lower = inner.to_lowercase();
        lower.split(|c: char| !c.is_alphanumeric()).any(|word| NOISE.contains(&word))
    });
    if let Some(i) = text.find(" | ") {
        text.truncate(i);
    }
    let text = text.trim();
    text.strip_suffix("- YouTube").unwrap_or(text).trim().to_owned()
}

fn clean_artist(artist: &str) -> String {
    let text = without_brackets(artist, |_| true);
    let text = text.trim();
    let text = text.strip_suffix("- Topic").unwrap_or(text).trim();
    let text = text.strip_suffix("VEVO").unwrap_or(text).trim();
    text.to_owned()
}

/// Removes "(…)" and "[…]" groups for which `drop` is true, and the space before them.
fn without_brackets(text: &str, drop: impl Fn(&str) -> bool) -> String {
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(start) = rest.find(['(', '[']) {
        let close = if rest[start..].starts_with('(') { ')' } else { ']' };
        let Some(len) = rest[start + 1..].find(close) else { break };
        let end = start + 1 + len; // index of the closing bracket
        out.push_str(&rest[..start]);
        if drop(&rest[start + 1..end]) {
            let trimmed = out.trim_end().len();
            out.truncate(trimmed);
        } else {
            out.push_str(&rest[start..=end]);
        }
        rest = &rest[end + 1..];
    }
    out.push_str(rest);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn query(title: &str, artist: &str) -> (String, String) {
        let q = TrackQuery::new(title, artist, 200_000).expect("a query");
        (q.track, q.artist)
    }

    #[test]
    fn strips_video_packaging_but_keeps_real_parts_of_the_name() {
        assert_eq!(query("Song (Official Video) [HD]", "Band"), ("Song".into(), "Band".into()));
        assert_eq!(query("Song (feat. Other)", "Band"), ("Song (feat. Other)".into(), "Band".into()));
        assert_eq!(query("Song | Live at Home", "Band"), ("Song".into(), "Band".into()));
    }

    #[test]
    fn splits_artist_and_title_from_video_titles() {
        assert_eq!(query("Band - Song (Clip officiel)", ""), ("Song".into(), "Band".into()));
        assert_eq!(query("Band - Song", "Band - Topic"), ("Song".into(), "Band".into()));
        assert_eq!(query("Intro - Part 2", "Band"), ("Intro - Part 2".into(), "Band".into()));
        assert_eq!(query("Song", "BandVEVO"), ("Song".into(), "Band".into()));
    }

    #[test]
    fn rounds_the_duration_and_drops_unknown_lengths() {
        assert_eq!(TrackQuery::new("a", "b", 201_600).and_then(|q| q.duration_s), Some(202));
        assert_eq!(TrackQuery::new("a", "b", 0).and_then(|q| q.duration_s), None);
        assert!(TrackQuery::new("  ", "b", 0).is_none());
    }

    #[test]
    fn keys_ignore_case() {
        assert_eq!(
            TrackQuery::new("Song", "Band", 0).map(|q| q.key()),
            TrackQuery::new("SONG", "band", 0).map(|q| q.key())
        );
    }
}
