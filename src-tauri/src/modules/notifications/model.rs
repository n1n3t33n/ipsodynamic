//! Pure notifications model: user settings (detail level, followed apps), what the
//! island may show of a notification, and which notifications are new.
//! Content the detail level forbids never leaves this module.

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{BTreeMap, BTreeSet};

/// Notifications shown in the expanded island.
pub const MAX_VISIBLE: usize = 4;
const MAX_TITLE_CHARS: usize = 120;
const MAX_BODY_CHARS: usize = 160;
const MAX_APP_CHARS: usize = 60;

/// How much of a notification the island shows (anyone looking at the screen sees it).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum Detail {
    /// App, title and the start of the text.
    #[default]
    Full,
    /// App and title, never the text.
    Title,
    /// Only the app name.
    AppOnly,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct NotificationSettings {
    pub detail: Detail,
    /// App key → display name. Empty by default: the user picks what to follow.
    pub followed_apps: BTreeMap<String, String>,
}

impl NotificationSettings {
    /// Settings stored in the config; anything unreadable falls back to the defaults.
    pub fn from_value(value: Option<&Value>) -> Self {
        value.and_then(|v| serde_json::from_value(v.clone()).ok()).unwrap_or_default()
    }

    pub fn to_value(&self) -> Value {
        serde_json::to_value(self).unwrap_or(Value::Null)
    }

    pub fn follows(&self, app_key: &str) -> bool {
        self.followed_apps.contains_key(app_key)
    }

    pub fn with_detail(&self, detail: Detail) -> Self {
        Self { detail, ..self.clone() }
    }

    /// Follows the app, or stops following it if it already was.
    pub fn with_app_toggled(&self, app_key: &str, app_name: &str) -> Self {
        let mut followed_apps = self.followed_apps.clone();
        if followed_apps.remove(app_key).is_none() {
            followed_apps.insert(app_key.to_owned(), app_name.to_owned());
        }
        Self { followed_apps, ..self.clone() }
    }
}

/// A notification as read from Windows.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct RawNotification {
    pub id: u32,
    pub app_key: String,
    pub app_name: String,
    pub title: Option<String>,
    pub body: Option<String>,
    pub created_ms: u64,
}

/// What the UI receives, already reduced to the chosen detail level.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationView {
    pub key: String,
    pub app: String,
    pub title: Option<String>,
    pub body: Option<String>,
    pub created_ms: u64,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationsState {
    pub active: bool,
    pub followed_count: usize,
    pub items: Vec<NotificationView>,
}

fn clip(text: &str, max: usize) -> Option<String> {
    let flat = text.split_whitespace().collect::<Vec<_>>().join(" ");
    if flat.is_empty() {
        return None;
    }
    if flat.chars().count() <= max {
        return Some(flat);
    }
    let cut: String = flat.chars().take(max).collect();
    Some(format!("{}…", cut.trim_end()))
}

/// Toast texts → (title, body): the first text is the title, the others form the body.
pub fn split_texts(texts: &[String]) -> (Option<String>, Option<String>) {
    let mut parts = texts.iter().filter(|t| !t.trim().is_empty());
    let title = parts.next().cloned();
    let body = parts.cloned().collect::<Vec<_>>().join(" ");
    (title, (!body.trim().is_empty()).then_some(body))
}

/// Stable identity of a notification across readings.
pub fn notification_key(raw: &RawNotification) -> String {
    format!("{}#{}", raw.app_key, raw.id)
}

pub fn view(raw: &RawNotification, detail: Detail) -> NotificationView {
    let title = match detail {
        Detail::Full | Detail::Title => raw.title.as_deref().and_then(|t| clip(t, MAX_TITLE_CHARS)),
        Detail::AppOnly => None,
    };
    let body = match detail {
        Detail::Full => raw.body.as_deref().and_then(|b| clip(b, MAX_BODY_CHARS)),
        Detail::Title | Detail::AppOnly => None,
    };
    NotificationView {
        key: notification_key(raw),
        app: clip(&raw.app_name, MAX_APP_CHARS).unwrap_or_else(|| "Application".to_owned()),
        title,
        body,
        created_ms: raw.created_ms,
    }
}

/// Followed notifications, newest first, reduced to the detail level.
pub fn state(batch: &[RawNotification], settings: &NotificationSettings) -> NotificationsState {
    let mut followed: Vec<&RawNotification> = batch.iter().filter(|n| settings.follows(&n.app_key)).collect();
    followed.sort_by_key(|n| std::cmp::Reverse(n.created_ms));
    NotificationsState {
        active: true,
        followed_count: settings.followed_apps.len(),
        items: followed.into_iter().take(MAX_VISIBLE).map(|n| view(n, settings.detail)).collect(),
    }
}

/// Apps present in a batch: key → display name.
pub fn apps_in(batch: &[RawNotification]) -> BTreeMap<String, String> {
    batch.iter().map(|n| (n.app_key.clone(), n.app_name.clone())).collect()
}

/// Remembers which notifications were already there, to spot new ones.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Tracker {
    primed: bool,
    seen: BTreeSet<String>,
}

impl Tracker {
    /// New tracker for `batch`, plus the notifications that appeared since last time.
    /// The first reading only learns what is already there: nothing counts as new.
    pub fn observe(&self, batch: &[RawNotification]) -> (Tracker, Vec<RawNotification>) {
        let fresh = if self.primed {
            batch.iter().filter(|n| !self.seen.contains(&notification_key(n))).cloned().collect()
        } else {
            Vec::new()
        };
        let seen = batch.iter().map(notification_key).collect();
        (Tracker { primed: true, seen }, fresh)
    }
}

#[cfg(test)]
#[path = "model_tests.rs"]
mod tests;
