use super::*;
use serde_json::json;

fn input(event: HookEvent) -> HookInput {
    HookInput { session_id: "s1".into(), cwd: r"C:\work\my-app".into(), event }
}

#[test]
fn parses_a_pre_tool_use_payload_and_drops_tool_input() {
    let payload = json!({
        "session_id": "abc", "cwd": "/home/u/proj", "hook_event_name": "PreToolUse",
        "tool_name": "Bash", "tool_input": { "command": "rm -rf secret" }
    });
    let parsed = parse_hook(&payload).expect("valid");
    assert_eq!(parsed.session_id, "abc");
    assert_eq!(parsed.event, HookEvent::ToolStarted("Bash".into()));
}

#[test]
fn only_permission_notifications_mean_waiting() {
    let base = |kind: &str| json!({ "session_id": "a", "hook_event_name": "Notification", "notification_type": kind });
    assert_eq!(parse_hook(&base("permission_prompt")).unwrap().event, HookEvent::PermissionNeeded);
    assert_eq!(parse_hook(&base("idle_prompt")).unwrap().event, HookEvent::Other);
}

#[test]
fn rejects_payloads_without_session_or_event() {
    assert!(parse_hook(&json!({ "hook_event_name": "Stop" })).is_err());
    assert!(parse_hook(&json!({ "session_id": "a" })).is_err());
}

#[test]
fn project_name_handles_both_separators() {
    assert_eq!(project_name(r"C:\work\my-app"), "my-app");
    assert_eq!(project_name("/home/u/proj/"), "proj");
    assert_eq!(project_name(""), "session");
}

#[test]
fn a_turn_goes_working_then_done() {
    let s = apply(&BTreeMap::new(), &input(HookEvent::PromptSubmitted), 1);
    assert_eq!(s["s1"].status, SessionStatus::Working);
    assert_eq!(s["s1"].project, "my-app");
    let s = apply(&s, &input(HookEvent::ToolStarted("Edit".into())), 2);
    assert_eq!(s["s1"].tool.as_deref(), Some("Edit"));
    let s = apply(&s, &input(HookEvent::TurnFinished), 3);
    assert_eq!(s["s1"].status, SessionStatus::Done);
    assert_eq!(s["s1"].tool, None);
}

#[test]
fn permission_keeps_the_current_tool() {
    let s = apply(&BTreeMap::new(), &input(HookEvent::ToolStarted("Bash".into())), 1);
    let s = apply(&s, &input(HookEvent::PermissionNeeded), 2);
    assert_eq!(s["s1"].status, SessionStatus::Waiting);
    assert_eq!(s["s1"].tool.as_deref(), Some("Bash"));
}

#[test]
fn session_end_removes_the_session_and_leaves_the_input_untouched() {
    let before = apply(&BTreeMap::new(), &input(HookEvent::SessionStart), 1);
    let after = apply(&before, &input(HookEvent::SessionEnded), 2);
    assert!(after.is_empty());
    assert_eq!(before.len(), 1, "input map must be unchanged");
}

#[test]
fn prune_drops_only_stale_sessions() {
    let s = apply(&BTreeMap::new(), &input(HookEvent::SessionStart), 1_000);
    assert_eq!(prune(&s, 2_000, 5_000).len(), 1);
    assert!(prune(&s, 10_000, 5_000).is_empty());
}

#[test]
fn session_count_and_text_sizes_are_bounded() {
    let mut s = BTreeMap::new();
    for i in 0..(MAX_SESSIONS as u64 + 10) {
        let input = HookInput { session_id: format!("s{i}"), cwd: "/p".into(), event: HookEvent::SessionStart };
        s = apply(&s, &input, i);
    }
    assert_eq!(s.len(), MAX_SESSIONS);
    assert!(!s.contains_key("s0"), "oldest sessions are evicted first");

    let long = "x".repeat(10_000);
    let payload = json!({ "session_id": long, "hook_event_name": "PreToolUse", "tool_name": long });
    let parsed = parse_hook(&payload).unwrap();
    assert_eq!(parsed.session_id.chars().count(), 128);
    assert!(matches!(parsed.event, HookEvent::ToolStarted(ref t) if t.chars().count() == 80));
    assert_eq!(project_name(&format!("/home/{long}")).chars().count(), 80);
}
