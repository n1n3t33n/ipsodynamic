//! Pure model of agent sessions: hook payload parsing and the session state machine.
//! Only the fields needed for display are kept — prompts and tool inputs are dropped.

use serde::Serialize;
use serde_json::Value;
use std::collections::BTreeMap;

pub const SOURCE_CLAUDE_CODE: &str = "claude-code";
/// Upper bounds so a misbehaving client cannot grow memory or the UI without limit.
pub const MAX_SESSIONS: usize = 64;
const MAX_ID_CHARS: usize = 128;
const MAX_LABEL_CHARS: usize = 80;

fn clip(text: &str, max_chars: usize) -> String {
    text.chars().take(max_chars).collect()
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum SessionStatus {
    /// Session open, nothing running.
    Idle,
    /// Processing a prompt or running a tool.
    Working,
    /// Needs the user (permission prompt).
    Waiting,
    /// Finished its turn.
    Done,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentSession {
    pub id: String,
    pub source: &'static str,
    pub project: String,
    pub status: SessionStatus,
    pub tool: Option<String>,
    pub updated_ms: u64,
}

#[derive(Clone, Debug, PartialEq)]
pub enum HookEvent {
    SessionStart,
    PromptSubmitted,
    ToolStarted(String),
    PermissionNeeded,
    TurnFinished,
    SessionEnded,
    Other,
}

#[derive(Clone, Debug, PartialEq)]
pub struct HookInput {
    pub session_id: String,
    pub cwd: String,
    pub event: HookEvent,
}

fn text<'a>(json: &'a Value, key: &str) -> Option<&'a str> {
    json.get(key).and_then(Value::as_str)
}

/// Extracts what the island needs from a Claude Code hook payload.
pub fn parse_hook(json: &Value) -> Result<HookInput, String> {
    let session_id = clip(text(json, "session_id").ok_or("missing session_id")?, MAX_ID_CHARS);
    let event_name = text(json, "hook_event_name").ok_or("missing hook_event_name")?;
    let event = match event_name {
        "SessionStart" => HookEvent::SessionStart,
        "UserPromptSubmit" => HookEvent::PromptSubmitted,
        "PreToolUse" => HookEvent::ToolStarted(clip(text(json, "tool_name").unwrap_or("tool"), MAX_LABEL_CHARS)),
        "Notification" if text(json, "notification_type") == Some("permission_prompt") => {
            HookEvent::PermissionNeeded
        }
        "Stop" => HookEvent::TurnFinished,
        "SessionEnd" => HookEvent::SessionEnded,
        _ => HookEvent::Other,
    };
    let cwd = text(json, "cwd").unwrap_or_default().to_owned();
    Ok(HookInput { session_id, cwd, event })
}

/// Last component of a Windows or Unix path, used as the project label.
pub fn project_name(cwd: &str) -> String {
    let last = cwd.trim_end_matches(['\\', '/']).rsplit(['\\', '/']).next().filter(|s| !s.is_empty());
    clip(last.unwrap_or("session"), MAX_LABEL_CHARS)
}

/// Removes the least recently updated sessions beyond `MAX_SESSIONS`.
fn evict_oldest(sessions: &mut BTreeMap<String, AgentSession>) {
    while sessions.len() > MAX_SESSIONS {
        let oldest = sessions.values().min_by_key(|s| s.updated_ms).map(|s| s.id.clone());
        match oldest {
            Some(id) => sessions.remove(&id),
            None => return,
        };
    }
}

fn next_state(event: &HookEvent, current: Option<&AgentSession>) -> Option<(SessionStatus, Option<String>)> {
    let keep = current.map(|s| (s.status, s.tool.clone()));
    match event {
        HookEvent::SessionStart => Some((SessionStatus::Idle, None)),
        HookEvent::PromptSubmitted => Some((SessionStatus::Working, None)),
        HookEvent::ToolStarted(tool) => Some((SessionStatus::Working, Some(tool.clone()))),
        HookEvent::PermissionNeeded => Some((SessionStatus::Waiting, keep.and_then(|k| k.1))),
        HookEvent::TurnFinished => Some((SessionStatus::Done, None)),
        HookEvent::SessionEnded => None,
        HookEvent::Other => Some(keep.unwrap_or((SessionStatus::Idle, None))),
    }
}

/// Returns the sessions after applying one hook event (the input map is untouched).
pub fn apply(
    sessions: &BTreeMap<String, AgentSession>,
    input: &HookInput,
    now_ms: u64,
) -> BTreeMap<String, AgentSession> {
    let mut next = sessions.clone();
    match next_state(&input.event, sessions.get(&input.session_id)) {
        None => {
            next.remove(&input.session_id);
        }
        Some((status, tool)) => {
            let project = match sessions.get(&input.session_id) {
                Some(s) if input.cwd.is_empty() => s.project.clone(),
                _ => project_name(&input.cwd),
            };
            next.insert(
                input.session_id.clone(),
                AgentSession {
                    id: input.session_id.clone(),
                    source: SOURCE_CLAUDE_CODE,
                    project,
                    status,
                    tool,
                    updated_ms: now_ms,
                },
            );
            evict_oldest(&mut next);
        }
    }
    next
}

/// Drops sessions silent for longer than `max_idle_ms` (e.g. a crashed terminal).
pub fn prune(sessions: &BTreeMap<String, AgentSession>, now_ms: u64, max_idle_ms: u64) -> BTreeMap<String, AgentSession> {
    sessions
        .iter()
        .filter(|(_, s)| now_ms.saturating_sub(s.updated_ms) <= max_idle_ms)
        .map(|(k, s)| (k.clone(), s.clone()))
        .collect()
}

#[cfg(test)]
#[path = "sessions_tests.rs"]
mod tests;
