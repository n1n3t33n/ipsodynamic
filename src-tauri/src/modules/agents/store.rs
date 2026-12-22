//! Thread-safe holder of the current sessions (the hook server writes, the UI reads).

use super::sessions::{self, AgentSession, HookInput};
use std::collections::BTreeMap;
use std::sync::{Mutex, MutexGuard};

#[derive(Default)]
pub struct SessionStore(Mutex<BTreeMap<String, AgentSession>>);

/// Most recent first, so the island shows the freshest activity.
fn ordered(map: &BTreeMap<String, AgentSession>) -> Vec<AgentSession> {
    let mut list: Vec<AgentSession> = map.values().cloned().collect();
    list.sort_by_key(|s| std::cmp::Reverse(s.updated_ms));
    list
}

impl SessionStore {
    fn lock(&self) -> MutexGuard<'_, BTreeMap<String, AgentSession>> {
        self.0.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    pub fn list(&self) -> Vec<AgentSession> {
        ordered(&self.lock())
    }

    /// Applies one hook event and returns the new list.
    pub fn apply(&self, input: &HookInput, now_ms: u64) -> Vec<AgentSession> {
        let mut guard = self.lock();
        *guard = sessions::apply(&guard, input, now_ms);
        ordered(&guard)
    }

    /// Drops stale sessions; returns the new list only if something was removed.
    pub fn prune(&self, now_ms: u64, max_idle_ms: u64) -> Option<Vec<AgentSession>> {
        let mut guard = self.lock();
        let next = sessions::prune(&guard, now_ms, max_idle_ms);
        if next.len() == guard.len() {
            return None;
        }
        *guard = next;
        Some(ordered(&guard))
    }

    pub fn clear(&self) {
        self.lock().clear();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::modules::agents::sessions::HookEvent;

    fn event(id: &str, event: HookEvent) -> HookInput {
        HookInput { session_id: id.into(), cwd: format!("/p/{id}"), event }
    }

    #[test]
    fn lists_most_recent_first() {
        let store = SessionStore::default();
        store.apply(&event("a", HookEvent::SessionStart), 1);
        let list = store.apply(&event("b", HookEvent::SessionStart), 2);
        assert_eq!(list.iter().map(|s| s.id.as_str()).collect::<Vec<_>>(), ["b", "a"]);
    }

    #[test]
    fn prune_reports_only_changes() {
        let store = SessionStore::default();
        store.apply(&event("a", HookEvent::SessionStart), 1_000);
        assert_eq!(store.prune(1_500, 1_000), None);
        assert_eq!(store.prune(5_000, 1_000), Some(vec![]));
        store.apply(&event("a", HookEvent::SessionStart), 1);
        store.clear();
        assert!(store.list().is_empty());
    }
}
