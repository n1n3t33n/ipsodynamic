//! LRCLIB (lrclib.net), a free and open lyrics database. Only the track title, the artist
//! and the duration are sent. Network errors are returned, never cached.

use super::lrc;
use super::query::TrackQuery;
use super::Lyrics;
use serde::Deserialize;
use std::time::Duration;
use ureq::Agent;

const API: &str = "https://lrclib.net/api";
const TIMEOUT: Duration = Duration::from_secs(6);
/// LRCLIB asks clients to name themselves.
const USER_AGENT: &str = concat!("ipsodynamic/", env!("CARGO_PKG_VERSION"));
/// A synced version whose length differs more than this would drift out of time.
const DURATION_TOLERANCE_S: f64 = 4.0;

/// One LRCLIB entry; only the fields we use.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Record {
    pub synced_lyrics: Option<String>,
    pub plain_lyrics: Option<String>,
    pub instrumental: bool,
    pub duration: Option<f64>,
}

pub fn agent() -> Agent {
    Agent::config_builder().timeout_global(Some(TIMEOUT)).user_agent(USER_AGENT).build().into()
}

/// Exact match first, then a search among close candidates.
pub fn fetch(agent: &Agent, q: &TrackQuery) -> Result<Lyrics, String> {
    if let Some(record) = exact(agent, q)? {
        let lyrics = to_lyrics(&record);
        if lyrics != Lyrics::Missing {
            return Ok(lyrics);
        }
    }
    Ok(best(&search(agent, q)?, q.duration_s))
}

fn exact(agent: &Agent, q: &TrackQuery) -> Result<Option<Record>, String> {
    let mut request = agent.get(format!("{API}/get")).query("track_name", &q.track);
    if !q.artist.is_empty() {
        request = request.query("artist_name", &q.artist);
    }
    if let Some(duration) = q.duration_s {
        request = request.query("duration", duration.to_string());
    }
    match request.call() {
        Ok(mut response) => response.body_mut().read_json::<Record>().map(Some).map_err(|e| format!("lrclib answer: {e}")),
        // 404: not in the database; other 4xx: not enough details for an exact match.
        Err(ureq::Error::StatusCode(code)) if (400..500).contains(&code) => Ok(None),
        Err(e) => Err(format!("lrclib: {e}")),
    }
}

fn search(agent: &Agent, q: &TrackQuery) -> Result<Vec<Record>, String> {
    let request = agent.get(format!("{API}/search"));
    let request = if q.artist.is_empty() {
        request.query("q", &q.track)
    } else {
        request.query("track_name", &q.track).query("artist_name", &q.artist)
    };
    let mut response = request.call().map_err(|e| format!("lrclib: {e}"))?;
    response.body_mut().read_json::<Vec<Record>>().map_err(|e| format!("lrclib answer: {e}"))
}

pub fn to_lyrics(record: &Record) -> Lyrics {
    if record.instrumental {
        return Lyrics::Instrumental;
    }
    let synced = record.synced_lyrics.as_deref().map(lrc::parse).unwrap_or_default();
    if !synced.is_empty() {
        return Lyrics::Synced { lines: synced };
    }
    let plain: Vec<String> = record
        .plain_lyrics
        .as_deref()
        .unwrap_or_default()
        .lines()
        .map(|l| l.trim().to_owned())
        .collect();
    let plain = trim_blank_edges(plain);
    if plain.is_empty() {
        Lyrics::Missing
    } else {
        Lyrics::Plain { lines: plain }
    }
}

fn trim_blank_edges(mut lines: Vec<String>) -> Vec<String> {
    while lines.last().is_some_and(String::is_empty) {
        lines.pop();
    }
    let leading = lines.iter().take_while(|l| l.is_empty()).count();
    lines.drain(..leading);
    lines
}

/// Best search result: synced lyrics of the right length, else plain text, else instrumental.
pub fn best(records: &[Record], duration_s: Option<u64>) -> Lyrics {
    let fits = |r: &Record| match (duration_s, r.duration) {
        (Some(wanted), Some(actual)) => (actual - wanted as f64).abs() <= DURATION_TOLERANCE_S,
        _ => true,
    };
    let candidates: Vec<Lyrics> = records.iter().filter(|r| fits(r)).map(to_lyrics).collect();
    let pick = |wanted: fn(&Lyrics) -> bool| candidates.iter().find(|l| wanted(l)).cloned();
    pick(|l| matches!(l, Lyrics::Synced { .. }))
        .or_else(|| pick(|l| matches!(l, Lyrics::Plain { .. })))
        .or_else(|| records.iter().map(to_lyrics).find(|l| matches!(l, Lyrics::Plain { .. })))
        .or_else(|| pick(|l| *l == Lyrics::Instrumental))
        .unwrap_or(Lyrics::Missing)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn record(synced: Option<&str>, plain: Option<&str>, duration: f64) -> Record {
        Record {
            synced_lyrics: synced.map(Into::into),
            plain_lyrics: plain.map(Into::into),
            instrumental: false,
            duration: Some(duration),
        }
    }

    #[test]
    fn prefers_synced_lyrics_of_the_right_length() {
        let records = [
            record(Some("[00:01.00] wrong length"), None, 250.0),
            record(None, Some("plain"), 200.0),
            record(Some("[00:01.00] right"), None, 202.0),
        ];
        let Lyrics::Synced { lines } = best(&records, Some(200)) else { panic!("synced expected") };
        assert_eq!(lines[0].text, "right");
    }

    #[test]
    fn falls_back_to_plain_text_even_of_another_length() {
        let records = [record(Some("[00:01.00] far"), None, 300.0), record(None, Some("\nline 1\n\nline 2\n"), 300.0)];
        assert_eq!(best(&records, Some(200)), Lyrics::Plain { lines: vec!["line 1".into(), "".into(), "line 2".into()] });
    }

    #[test]
    fn reports_instrumental_and_missing() {
        let instrumental = Record { instrumental: true, ..Record::default() };
        assert_eq!(best(&[instrumental], None), Lyrics::Instrumental);
        assert_eq!(best(&[], Some(100)), Lyrics::Missing);
        assert_eq!(to_lyrics(&record(Some("no timestamps"), Some("  "), 1.0)), Lyrics::Missing);
    }

    #[test]
    fn reads_lrclib_json() {
        let json = r#"{"id":1,"trackName":"t","syncedLyrics":"[00:02.00] hi","plainLyrics":"hi","instrumental":false,"duration":120.0}"#;
        let record: Record = serde_json::from_str(json).expect("valid record");
        assert!(matches!(to_lyrics(&record), Lyrics::Synced { .. }));
    }

    /// Real request to lrclib.net: run by hand with `cargo test -- --ignored`.
    #[test]
    #[ignore = "needs the network"]
    fn finds_synced_lyrics_of_a_well_known_song() {
        let q = TrackQuery::new("Bohemian Rhapsody", "Queen", 354_000).expect("a query");
        let lyrics = fetch(&agent(), &q).expect("lrclib answers");
        let Lyrics::Synced { lines } = lyrics else { panic!("synced lyrics expected, got {lyrics:?}") };
        assert!(lines.len() > 20);
    }
}
