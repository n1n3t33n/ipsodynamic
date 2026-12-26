//! Pure model of the pinned apps: what may be pinned, the default set, and the list
//! operations (add, remove, reorder). Nothing here touches the disk or starts a program.

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::path::{Path, PathBuf};

/// Tiles in the grid; beyond that the user removes one first.
pub const MAX_APPS: usize = 18;
pub const MAX_LABEL_CHARS: usize = 24;
const MAX_TARGET_CHARS: usize = 2048;

/// Tools the island knows how to start itself (no path needed).
pub const TOOL_EDITOR: &str = "tool:vscode";
pub const TOOL_TERMINAL: &str = "tool:terminal";

/// Schemes that run code or reach the file system on their own: never pinned.
const BLOCKED_SCHEMES: [&str; 11] =
    ["file", "javascript", "vbscript", "data", "about", "ms-msdt", "search-ms", "search", "ms-officecmd", "ms-appinstaller", "shell"];

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PinnedApp {
    pub id: String,
    pub label: String,
    pub target: String,
}

/// What a target is, which decides how it is opened and how its tile looks.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum TargetKind {
    /// A tool the island starts itself (VS Code, terminal).
    Tool,
    /// http(s) address, opened in the browser.
    Web,
    /// An app link such as `ms-settings:` or `spotify:`.
    Protocol,
    /// A program, shortcut or document on disk.
    File,
}

/// Key of the pinned list in the module's settings object; the other keys are the options
/// of the settings window (`REAL_ICONS_KEY`...), saved next to it.
pub const APPS_KEY: &str = "apps";
pub const REAL_ICONS_KEY: &str = "realIcons";

/// Saved under the module's settings; `apps` absent = never edited, the defaults apply.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct AppsSettings {
    pub apps: Option<Vec<PinnedApp>>,
    /// Show the Windows icon of pinned programs (off by default).
    pub real_icons: bool,
}

impl AppsSettings {
    /// Each key is read on its own, so one bad value never loses the rest. Anything
    /// unreadable (including the former project-folder settings) gives the defaults.
    pub fn from_value(value: Option<&Value>) -> Self {
        let get = |key: &str| value.and_then(|v| v.get(key));
        Self {
            apps: get(APPS_KEY).and_then(|v| serde_json::from_value(v.clone()).ok()),
            real_icons: get(REAL_ICONS_KEY).and_then(Value::as_bool).unwrap_or(false),
        }
    }

    /// The saved list, keeping only entries that are still valid.
    pub fn effective(&self) -> Vec<PinnedApp> {
        match &self.apps {
            None => default_apps(),
            Some(apps) => apps.iter().filter(|a| classify(&a.target).is_ok()).take(MAX_APPS).cloned().collect(),
        }
    }
}

/// Ready-made tiles offered by the "Ajouter" view: label and target.
pub const PRESETS: [(&str, &str); 16] = [
    ("VS Code", TOOL_EDITOR),
    ("Terminal", TOOL_TERMINAL),
    ("Paramètres", "ms-settings:"),
    ("Capture", "ms-screenclip:"),
    ("Calculatrice", "calculator:"),
    ("Spotify", "spotify:"),
    ("YouTube", "https://www.youtube.com"),
    ("GitHub", "https://github.com"),
    ("Gmail", "https://mail.google.com"),
    ("Météo", "msnweather:"),
    // Web assistants (opened in the browser, HTTPS only).
    ("Claude", "https://claude.ai"),
    ("ChatGPT", "https://chatgpt.com"),
    ("Gemini", "https://gemini.google.com"),
    ("Mistral", "https://chat.mistral.ai"),
    ("Perplexity", "https://www.perplexity.ai"),
    ("Copilot", "https://copilot.microsoft.com"),
];

/// The first presets, pinned until the user edits the list.
const DEFAULT_COUNT: usize = 6;

pub fn default_apps() -> Vec<PinnedApp> {
    PRESETS
        .iter()
        .take(DEFAULT_COUNT)
        .enumerate()
        .map(|(i, (label, target))| PinnedApp { id: format!("default-{i}"), label: (*label).into(), target: (*target).into() })
        .collect()
}

fn scheme_of(target: &str) -> Option<&str> {
    let (scheme, _) = target.split_once(':')?;
    let valid = scheme.len() >= 2
        && scheme.len() <= 32
        && scheme.starts_with(|c: char| c.is_ascii_alphabetic())
        && scheme.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '+' | '-' | '.'));
    valid.then_some(scheme)
}

fn is_absolute_windows_path(target: &str) -> bool {
    let bytes = target.as_bytes();
    bytes.len() > 3 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' && matches!(bytes[2], b'\\' | b'/')
}

/// Checks a target typed or dropped by the user. Files are only checked for their form
/// here; whether they exist is checked when they are opened.
pub fn classify(target: &str) -> Result<TargetKind, String> {
    let target = target.trim();
    if target.is_empty() {
        return Err("indiquez une adresse, un lien d'app ou un fichier".into());
    }
    if target.chars().count() > MAX_TARGET_CHARS || target.chars().any(char::is_control) {
        return Err("cette cible n'est pas valide".into());
    }
    if target == TOOL_EDITOR || target == TOOL_TERMINAL {
        return Ok(TargetKind::Tool);
    }
    if is_absolute_windows_path(target) {
        return Ok(TargetKind::File);
    }
    let Some(scheme) = scheme_of(target).map(str::to_ascii_lowercase) else {
        return Err("adresse inconnue : commencez par https://, un lien d'app (ms-settings:) ou C:\\…".into());
    };
    if BLOCKED_SCHEMES.contains(&scheme.as_str()) || scheme == "tool" {
        return Err(format!("les liens « {scheme}: » ne peuvent pas être épinglés"));
    }
    match scheme.as_str() {
        "http" | "https" => {
            let url = tauri::Url::parse(target).map_err(|_| "adresse web invalide".to_owned())?;
            if url.host_str().is_none_or(str::is_empty) {
                return Err("adresse web invalide".into());
            }
            Ok(TargetKind::Web)
        }
        _ => Ok(TargetKind::Protocol),
    }
}

fn capitalized(text: &str) -> String {
    let mut chars = text.chars();
    chars.next().map(|c| c.to_uppercase().chain(chars).collect()).unwrap_or_default()
}

fn clamp_label(text: &str) -> String {
    text.trim().chars().take(MAX_LABEL_CHARS).collect::<String>().trim_end().to_owned()
}

/// A label when the user gave none: the site name, the file name, or the link's scheme.
pub fn label_for(target: &str) -> String {
    let target = target.trim();
    let label = match classify(target) {
        Ok(TargetKind::Web) => tauri::Url::parse(target)
            .ok()
            .and_then(|u| u.host_str().map(|h| h.trim_start_matches("www.").split('.').next().unwrap_or(h).to_owned()))
            .map(|h| capitalized(&h)),
        Ok(TargetKind::File) => Path::new(target).file_stem().map(|s| s.to_string_lossy().into_owned()),
        Ok(TargetKind::Protocol) => scheme_of(target).map(|s| capitalized(s.trim_start_matches("ms-"))),
        Ok(TargetKind::Tool) => PRESETS.iter().find(|(_, t)| *t == target).map(|(l, _)| (*l).to_owned()),
        Err(_) => None,
    };
    clamp_label(&label.unwrap_or_else(|| "App".into()))
}

/// The list with one more tile at the end. Same target twice is refused.
pub fn with_added(apps: &[PinnedApp], label: &str, target: &str, id: String) -> Result<Vec<PinnedApp>, String> {
    let target = target.trim();
    classify(target)?;
    if apps.len() >= MAX_APPS {
        return Err(format!("{MAX_APPS} apps au plus : retirez-en une d'abord"));
    }
    if apps.iter().any(|a| a.target.eq_ignore_ascii_case(target)) {
        return Err("cette app est déjà épinglée".into());
    }
    let label = match clamp_label(label) {
        l if l.is_empty() => label_for(target),
        l => l,
    };
    let mut next = apps.to_vec();
    next.push(PinnedApp { id, label, target: target.to_owned() });
    Ok(next)
}

pub fn without(apps: &[PinnedApp], id: &str) -> Vec<PinnedApp> {
    apps.iter().filter(|a| a.id != id).cloned().collect()
}

/// The same tiles in the order of `ids`, which must name each of them once.
pub fn reordered(apps: &[PinnedApp], ids: &[String]) -> Result<Vec<PinnedApp>, String> {
    if ids.len() != apps.len() {
        return Err("the new order does not list every app".into());
    }
    ids.iter()
        .enumerate()
        .map(|(i, id)| {
            if ids[..i].contains(id) {
                return Err(format!("app '{id}' is listed twice"));
            }
            apps.iter().find(|a| &a.id == id).cloned().ok_or_else(|| format!("unknown app '{id}'"))
        })
        .collect()
}

/// The address inside a Windows internet shortcut (`.url` file): its `URL=` line.
pub fn internet_shortcut_url(content: &str) -> Option<String> {
    content
        .lines()
        .find_map(|line| line.trim().strip_prefix("URL=").or_else(|| line.trim().strip_prefix("url=")))
        .map(|url| url.trim().to_owned())
        .filter(|url| !url.is_empty())
}

/// The module's settings object with the pinned list replaced and every other key kept.
pub fn with_apps(stored: Option<&Value>, apps: &[PinnedApp]) -> Value {
    let mut object = stored.and_then(Value::as_object).cloned().unwrap_or_default();
    object.insert(APPS_KEY.to_owned(), serde_json::to_value(apps).unwrap_or_default());
    Value::Object(object)
}

/// What the UI receives for each tile.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppView {
    pub id: String,
    pub label: String,
    pub target: String,
    pub kind: TargetKind,
    /// `data:image/png` of the program's own icon, when "real icons" is on and one was found.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub icon: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PresetView {
    pub label: &'static str,
    pub target: &'static str,
    pub kind: TargetKind,
    /// Already in the grid.
    pub pinned: bool,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppsState {
    pub active: bool,
    pub apps: Vec<AppView>,
    pub presets: Vec<PresetView>,
}

pub fn state(apps: &[PinnedApp]) -> AppsState {
    let views = apps
        .iter()
        .filter_map(|a| classify(&a.target).ok().map(|kind| AppView { id: a.id.clone(), label: a.label.clone(), target: a.target.clone(), kind, icon: None }))
        .collect();
    let presets = PRESETS
        .iter()
        .filter_map(|(label, target)| {
            let kind = classify(target).ok()?;
            Some(PresetView { label, target, kind, pinned: apps.iter().any(|a| a.target.eq_ignore_ascii_case(target)) })
        })
        .collect();
    AppsState { active: true, apps: views, presets }
}

/// Where VS Code may be installed, most likely first: the per-user and machine-wide
/// installs, then next to a `bin\code.cmd` found on PATH.
pub fn editor_candidates(local_app_data: Option<&Path>, program_files: Option<&Path>, path_dirs: &[PathBuf]) -> Vec<PathBuf> {
    let installs = [local_app_data.map(|d| d.join("Programs")), program_files.map(Path::to_path_buf)];
    let mut candidates: Vec<PathBuf> =
        installs.into_iter().flatten().map(|d| d.join("Microsoft VS Code").join("Code.exe")).collect();
    candidates.extend(
        path_dirs
            .iter()
            .filter(|d| d.file_name().is_some_and(|n| n.eq_ignore_ascii_case("bin")))
            .filter_map(|d| d.parent())
            .map(|d| d.join("Code.exe")),
    );
    candidates
}

#[cfg(test)]
#[path = "model_tests.rs"]
mod tests;
