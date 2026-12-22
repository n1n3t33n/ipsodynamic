//! Adds/removes ipsodynamic's HTTP hooks in Claude Code's `settings.json`.
//! Only entries whose URL contains `HOOK_PATH` are ever touched; everything else in the
//! file is preserved (key order included). The file is backed up before each write.

use serde_json::{json, Map, Value};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

/// Path component that identifies our hooks.
pub const HOOK_PATH: &str = "/ipsodynamic/claude-code";
pub const TOKEN_HEADER: &str = "X-Ipsodynamic-Token";
/// Events the island listens to. Prompt text and tool inputs are never stored.
pub const EVENTS: [&str; 6] = ["SessionStart", "UserPromptSubmit", "PreToolUse", "Notification", "Stop", "SessionEnd"];
/// Seconds Claude Code waits for the island; failures never block Claude Code.
const HOOK_TIMEOUT_S: u64 = 2;

pub fn hook_url(port: u16) -> String {
    format!("http://127.0.0.1:{port}{HOOK_PATH}")
}

fn is_ours(hook: &Value) -> bool {
    hook.get("url").and_then(Value::as_str).is_some_and(|u| u.contains(HOOK_PATH))
}

/// True when at least one of our hooks is present (verification helper).
#[cfg(test)]
pub fn is_connected(settings: &Value) -> bool {
    settings
        .get("hooks")
        .and_then(Value::as_object)
        .into_iter()
        .flat_map(|events| events.values())
        .filter_map(Value::as_array)
        .flatten()
        .filter_map(|group| group.get("hooks").and_then(Value::as_array))
        .flatten()
        .any(is_ours)
}

fn strip_groups(groups: &[Value]) -> Vec<Value> {
    groups
        .iter()
        .filter_map(|group| {
            let Some(hooks) = group.get("hooks").and_then(Value::as_array) else {
                return Some(group.clone());
            };
            let kept: Vec<Value> = hooks.iter().filter(|h| !is_ours(h)).cloned().collect();
            if kept.is_empty() {
                return None;
            }
            let mut next = group.clone();
            next["hooks"] = Value::Array(kept);
            Some(next)
        })
        .collect()
}

/// Returns `settings` without any of our hooks; empty containers we emptied are removed.
pub fn without_ours(settings: &Value) -> Value {
    let mut next = settings.clone();
    let Some(events) = settings.get("hooks").and_then(Value::as_object) else {
        return next;
    };
    let mut kept = Map::new();
    for (name, groups) in events {
        match groups.as_array() {
            Some(list) => {
                let stripped = strip_groups(list);
                if !stripped.is_empty() {
                    kept.insert(name.clone(), Value::Array(stripped));
                }
            }
            None => {
                kept.insert(name.clone(), groups.clone());
            }
        }
    }
    if kept.is_empty() {
        if let Some(obj) = next.as_object_mut() {
            obj.remove("hooks");
        }
    } else {
        next["hooks"] = Value::Object(kept);
    }
    next
}

/// Refuses layouts we would otherwise have to overwrite (never destroy what we don't understand).
fn check_shape(settings: &Value) -> Result<(), String> {
    if !settings.is_object() {
        return Err("settings.json must contain a JSON object".into());
    }
    let Some(hooks) = settings.get("hooks") else { return Ok(()) };
    let events = hooks.as_object().ok_or("\"hooks\" in settings.json is not an object")?;
    match EVENTS.iter().find(|e| events.get(**e).is_some_and(|v| !v.is_array())) {
        Some(event) => Err(format!("\"hooks.{event}\" in settings.json is not a list")),
        None => Ok(()),
    }
}

/// Returns `settings` with exactly one set of our hooks (idempotent; refreshes the token).
pub fn with_ours(settings: &Value, port: u16, token: &str) -> Result<Value, String> {
    check_shape(settings)?;
    let mut next = without_ours(settings);
    if next.get("hooks").is_none() {
        next["hooks"] = json!({});
    }
    let hook = json!({
        "type": "http",
        "url": hook_url(port),
        "headers": { TOKEN_HEADER: token },
        "timeout": HOOK_TIMEOUT_S,
        "onFailure": "continue"
    });
    for event in EVENTS {
        let groups = next["hooks"].get(event).and_then(Value::as_array).cloned().unwrap_or_default();
        let mut groups = groups;
        groups.push(json!({ "hooks": [hook.clone()] }));
        next["hooks"][event] = Value::Array(groups);
    }
    Ok(next)
}

/// Reads settings; a missing file is an empty object, invalid JSON is an error (never overwritten).
pub fn read_settings(path: &Path) -> Result<Value, String> {
    match fs::read_to_string(path) {
        Ok(text) => serde_json::from_str(text.trim_start_matches('\u{feff}'))
            .map_err(|e| format!("{} is not valid JSON: {e}", path.display())),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(json!({})),
        Err(e) => Err(format!("cannot read {}: {e}", path.display())),
    }
}

const BACKUP_PREFIX: &str = "settings.json.ipsodynamic-";
const BACKUP_SUFFIX: &str = ".bak";
/// Our backups older than the most recent ones are removed (the user's own files never are).
const BACKUPS_KEPT: usize = 5;

fn prune_backups(dir: &Path) {
    let Ok(entries) = fs::read_dir(dir) else { return };
    let mut ours: Vec<PathBuf> = entries
        .filter_map(Result::ok)
        .map(|e| e.path())
        .filter(|p| {
            p.file_name().and_then(|n| n.to_str()).is_some_and(|n| n.starts_with(BACKUP_PREFIX) && n.ends_with(BACKUP_SUFFIX))
        })
        .collect();
    ours.sort(); // millisecond stamps of equal width sort chronologically
    for old in ours.iter().take(ours.len().saturating_sub(BACKUPS_KEPT)) {
        if let Err(e) = fs::remove_file(old) {
            eprintln!("[agents] cannot remove old backup {}: {e}", old.display());
        }
    }
}

/// Copies the current file next to itself; returns the backup path (None if no file yet).
pub fn backup(path: &Path) -> Result<Option<PathBuf>, String> {
    if !path.exists() {
        return Ok(None);
    }
    let dir = path.parent().ok_or("settings path has no parent folder")?;
    let stamp = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0);
    let mut target = dir.join(format!("{BACKUP_PREFIX}{stamp:015}{BACKUP_SUFFIX}"));
    let mut suffix = 1;
    while target.exists() {
        target = dir.join(format!("{BACKUP_PREFIX}{stamp:015}-{suffix}{BACKUP_SUFFIX}"));
        suffix += 1;
    }
    fs::copy(path, &target).map_err(|e| format!("backup failed: {e}"))?;
    prune_backups(dir);
    Ok(Some(target))
}

/// Writes through a synced temporary file then renames it, so a crash or power loss never
/// leaves half a file. A symlinked settings.json (dotfiles) is written through, not replaced.
pub fn write_settings(path: &Path, settings: &Value) -> Result<(), String> {
    let target = fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
    let text = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())? + "\n";
    let tmp = target.with_extension("json.ipsodynamic-tmp");
    let written = fs::File::create(&tmp)
        .and_then(|mut file| file.write_all(text.as_bytes()).and_then(|()| file.sync_all()));
    if let Err(e) = written {
        let _ = fs::remove_file(&tmp);
        return Err(format!("cannot write {}: {e}", tmp.display()));
    }
    fs::rename(&tmp, &target).map_err(|e| format!("cannot replace {}: {e}", target.display()))
}

/// Claude Code's user settings file: `$CLAUDE_CONFIG_DIR/settings.json`, else `~/.claude/settings.json`.
pub fn settings_path(home: &Path, config_dir_env: Option<&str>) -> PathBuf {
    match config_dir_env.filter(|d| !d.trim().is_empty()) {
        Some(dir) => PathBuf::from(dir).join("settings.json"),
        None => home.join(".claude").join("settings.json"),
    }
}

/// Applies `change` to the settings file. Writes (after a backup) only when something changed.
/// Returns whether the file was written.
pub fn update_file(path: &Path, change: impl FnOnce(&Value) -> Result<Value, String>) -> Result<bool, String> {
    let current = read_settings(path)?;
    let next = change(&current)?;
    if next == current {
        return Ok(false);
    }
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| format!("cannot create {}: {e}", dir.display()))?;
    }
    backup(path)?;
    write_settings(path, &next)?;
    Ok(true)
}

#[cfg(test)]
#[path = "installer_tests.rs"]
mod tests;
