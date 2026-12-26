//! Parser for LRC, the "[mm:ss.xx] text" format of synced lyrics.

use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LyricLine {
    /// When the line starts, from the beginning of the track.
    pub time_ms: u64,
    /// Empty for an instrumental gap: the island then shows no line.
    pub text: String,
}

/// Lines sorted by time. Metadata tags ([ar:…]) are skipped, an [offset:±ms] tag is applied,
/// a line with several timestamps is repeated, and runs of empty lines collapse into one.
pub fn parse(source: &str) -> Vec<LyricLine> {
    let offset = source.lines().find_map(offset_tag).unwrap_or(0);
    let mut lines: Vec<LyricLine> = source.lines().flat_map(|line| timed_line(line, offset)).collect();
    lines.sort_by_key(|l| l.time_ms); // stable: same time keeps the file order
    lines.dedup_by(|next, prev| next.text.is_empty() && prev.text.is_empty());
    let leading_gaps = lines.iter().take_while(|l| l.text.is_empty()).count();
    lines.drain(..leading_gaps);
    lines
}

/// "[offset:+250]": the lyrics must show 250 ms earlier.
fn offset_tag(line: &str) -> Option<i64> {
    let inner = line.trim().strip_prefix("[offset:")?.strip_suffix(']')?;
    inner.trim().trim_start_matches('+').parse().ok()
}

fn timed_line(line: &str, offset_ms: i64) -> Vec<LyricLine> {
    let mut rest = line.trim();
    let mut times = Vec::new();
    while let Some(after) = rest.strip_prefix('[') {
        let Some(end) = after.find(']') else { break };
        let Some(ms) = timestamp(&after[..end]) else { break };
        times.push(ms);
        rest = after[end + 1..].trim_start();
    }
    let text = rest.trim();
    times
        .into_iter()
        .map(|ms| LyricLine { time_ms: ms.saturating_add_signed(-offset_ms), text: text.to_owned() })
        .collect()
}

/// "01:02.5", "01:02.50", "01:02.500", "01:02:50" or "01:02" → milliseconds.
fn timestamp(tag: &str) -> Option<u64> {
    let (minutes, seconds) = tag.split_once(':')?;
    let minutes: u64 = digits(minutes)?;
    let (whole, fraction) = match seconds.find(['.', ':']) {
        Some(i) => (&seconds[..i], &seconds[i + 1..]),
        None => (seconds, ""),
    };
    let whole: u64 = digits(whole)?;
    if whole >= 60 {
        return None;
    }
    let fraction_ms = if fraction.is_empty() {
        0
    } else {
        let kept = &fraction[..fraction.len().min(3)];
        digits(kept)? * 10u64.pow(3 - kept.len() as u32)
    };
    Some(minutes * 60_000 + whole * 1000 + fraction_ms)
}

fn digits(s: &str) -> Option<u64> {
    if s.is_empty() || !s.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    s.parse().ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn line(time_ms: u64, text: &str) -> LyricLine {
        LyricLine { time_ms, text: text.into() }
    }

    #[test]
    fn reads_every_timestamp_precision() {
        let lrc = "[ar:Someone]\n[00:01.5] one\n[00:02.25]two\n[00:03.125] three\n[00:04:50] four\n[00:05] five";
        assert_eq!(
            parse(lrc),
            vec![line(1500, "one"), line(2250, "two"), line(3125, "three"), line(4500, "four"), line(5000, "five")]
        );
    }

    #[test]
    fn repeats_lines_with_several_timestamps_and_sorts_them() {
        assert_eq!(
            parse("[00:10.00][00:02.00] chorus\n[00:05.00] verse"),
            vec![line(2000, "chorus"), line(5000, "verse"), line(10000, "chorus")]
        );
    }

    #[test]
    fn keeps_one_gap_for_instrumental_parts_but_none_at_the_start() {
        let lrc = "[00:00.50]\n[00:01.00] a\n[00:02.00]\n[00:03.00]\n[00:04.00] b";
        assert_eq!(parse(lrc), vec![line(1000, "a"), line(2000, ""), line(4000, "b")]);
    }

    #[test]
    fn applies_the_offset_tag() {
        assert_eq!(parse("[offset:+500]\n[00:02.00] a"), vec![line(1500, "a")]);
        assert_eq!(parse("[offset:-500]\n[00:00.20] a"), vec![line(700, "a")]);
        assert_eq!(parse("[offset:900]\n[00:00.20] a"), vec![line(0, "a")]);
    }

    #[test]
    fn ignores_malformed_tags() {
        assert_eq!(parse("[aa:bb] x\n[01:75.00] y\nplain text"), vec![]);
    }
}
