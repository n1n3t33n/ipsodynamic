//! Pure clipboard history: newest first, no duplicates, bounded, memory only.
//! Full texts stay in Rust; the UI only receives one-line previews.

use serde::Serialize;

pub const MAX_ENTRIES: usize = 25;
/// Bigger copies (logs, whole files) are not recorded.
pub const MAX_TEXT_CHARS: usize = 100_000;
const PREVIEW_CHARS: usize = 120;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Entry {
    pub id: u64,
    pub text: String,
    pub copied_ms: u64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EntryPreview {
    pub id: u64,
    pub preview: String,
    pub chars: usize,
    pub lines: usize,
    pub copied_ms: u64,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct History {
    entries: Vec<Entry>,
    next_id: u64,
}

/// Worth keeping: not blank and not huge.
pub fn is_recordable(text: &str) -> bool {
    !text.trim().is_empty() && text.chars().count() <= MAX_TEXT_CHARS
}

/// One line, whitespace collapsed, cut with an ellipsis.
pub fn preview(text: &str) -> String {
    let flat = text.split_whitespace().collect::<Vec<_>>().join(" ");
    if flat.chars().count() <= PREVIEW_CHARS {
        return flat;
    }
    let cut: String = flat.chars().take(PREVIEW_CHARS).collect();
    format!("{}…", cut.trim_end())
}

/// `CanIncludeInClipboardHistory` (set by password managers): absent → allowed,
/// 0 → refused, unreadable → refused to stay on the safe side.
pub fn history_allowed(flag: Option<&[u8]>) -> bool {
    match flag {
        None => true,
        Some([a, b, c, d, ..]) => u32::from_le_bytes([*a, *b, *c, *d]) != 0,
        Some(_) => false,
    }
}

impl History {
    #[cfg(test)]
    pub fn entries(&self) -> &[Entry] {
        &self.entries
    }

    pub fn find(&self, id: u64) -> Option<&Entry> {
        self.entries.iter().find(|e| e.id == id)
    }

    /// New history with `text` on top. A text already present moves up and keeps its id.
    /// Returns None when nothing changes (not recordable, or already the newest entry).
    pub fn with_copy(&self, text: &str, now_ms: u64) -> Option<History> {
        if !is_recordable(text) || self.entries.first().is_some_and(|e| e.text == text) {
            return None;
        }
        let existing = self.entries.iter().find(|e| e.text == text).map(|e| e.id);
        let (id, next_id) = match existing {
            Some(id) => (id, self.next_id),
            None => (self.next_id, self.next_id + 1),
        };
        let top = Entry { id, text: text.to_owned(), copied_ms: now_ms };
        let rest = self.entries.iter().filter(|e| e.id != id).take(MAX_ENTRIES - 1).cloned();
        Some(History { entries: std::iter::once(top).chain(rest).collect(), next_id })
    }

    pub fn without(&self, id: u64) -> History {
        History {
            entries: self.entries.iter().filter(|e| e.id != id).cloned().collect(),
            next_id: self.next_id,
        }
    }

    /// Empty history that keeps counting ids, so old ids never point at new texts.
    pub fn cleared(&self) -> History {
        History { entries: Vec::new(), next_id: self.next_id }
    }

    pub fn previews(&self) -> Vec<EntryPreview> {
        self.entries
            .iter()
            .map(|e| EntryPreview {
                id: e.id,
                preview: preview(&e.text),
                chars: e.text.chars().count(),
                lines: e.text.lines().count().max(1),
                copied_ms: e.copied_ms,
            })
            .collect()
    }
}

#[cfg(test)]
#[path = "history_tests.rs"]
mod tests;
