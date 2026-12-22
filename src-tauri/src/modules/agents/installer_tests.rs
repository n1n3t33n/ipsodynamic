use super::*;
use serde_json::json;

fn user_settings() -> Value {
    json!({
        "model": "opus",
        "hooks": {
            "PreToolUse": [
                { "matcher": "Bash", "hooks": [{ "type": "command", "command": "my-guard.sh" }] }
            ]
        },
        "theme": "dark"
    })
}

#[test]
fn connect_adds_one_group_per_event_and_keeps_user_hooks() {
    let next = with_ours(&user_settings(), 47831, "tok").expect("object");
    for event in EVENTS {
        assert!(next["hooks"][event].as_array().is_some(), "{event} missing");
    }
    let pre = next["hooks"]["PreToolUse"].as_array().unwrap();
    assert_eq!(pre.len(), 2, "user group + ours");
    assert_eq!(pre[0]["hooks"][0]["command"], "my-guard.sh");
    assert_eq!(pre[1]["hooks"][0]["url"], "http://127.0.0.1:47831/ipsodynamic/claude-code");
    assert_eq!(pre[1]["hooks"][0]["headers"][TOKEN_HEADER], "tok");
    assert_eq!(pre[1]["hooks"][0]["onFailure"], "continue");
    assert_eq!(next["model"], "opus");
    assert_eq!(next["theme"], "dark");
}

#[test]
fn connect_is_idempotent_and_refreshes_the_token() {
    let once = with_ours(&user_settings(), 47831, "old").unwrap();
    let twice = with_ours(&once, 47831, "new").unwrap();
    assert_eq!(twice["hooks"]["PreToolUse"].as_array().unwrap().len(), 2);
    assert_eq!(twice["hooks"]["Stop"].as_array().unwrap().len(), 1);
    assert_eq!(twice["hooks"]["Stop"][0]["hooks"][0]["headers"][TOKEN_HEADER], "new");
}

#[test]
fn disconnect_restores_the_original_settings_exactly() {
    let original = user_settings();
    let connected = with_ours(&original, 47831, "tok").unwrap();
    assert!(is_connected(&connected));
    let restored = without_ours(&connected);
    assert_eq!(restored, original);
    assert!(!is_connected(&restored));
}

#[test]
fn disconnect_removes_the_hooks_key_when_only_ours_were_there() {
    let connected = with_ours(&json!({ "model": "opus" }), 47831, "tok").unwrap();
    assert_eq!(without_ours(&connected), json!({ "model": "opus" }));
}

#[test]
fn key_order_is_preserved() {
    let connected = with_ours(&user_settings(), 47831, "tok").unwrap();
    let keys: Vec<_> = connected.as_object().unwrap().keys().cloned().collect();
    assert_eq!(keys, vec!["model", "hooks", "theme"]);
}

#[test]
fn rejects_non_object_settings() {
    assert!(with_ours(&json!([1, 2]), 47831, "tok").is_err());
}

#[test]
fn file_round_trip_with_backup() {
    let dir = std::env::temp_dir().join(format!("ipsodynamic-installer-{}", std::process::id()));
    fs::create_dir_all(&dir).unwrap();
    let path = dir.join("settings.json");
    assert_eq!(read_settings(&path).unwrap(), json!({}), "missing file reads as empty");
    assert_eq!(backup(&path).unwrap(), None);

    write_settings(&path, &user_settings()).unwrap();
    let saved = backup(&path).unwrap().expect("backup created");
    assert_eq!(read_settings(&saved).unwrap(), user_settings());
    assert_eq!(read_settings(&path).unwrap(), user_settings());
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn invalid_json_is_an_error_not_an_overwrite() {
    let dir = std::env::temp_dir().join(format!("ipsodynamic-installer-bad-{}", std::process::id()));
    fs::create_dir_all(&dir).unwrap();
    let path = dir.join("settings.json");
    fs::write(&path, "{ broken").unwrap();
    assert!(read_settings(&path).is_err());
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn settings_path_honours_claude_config_dir() {
    let home = Path::new("C:/Users/me");
    assert_eq!(settings_path(home, None), home.join(".claude").join("settings.json"));
    assert_eq!(settings_path(home, Some("  ")), home.join(".claude").join("settings.json"));
    assert_eq!(settings_path(home, Some("D:/cc")), PathBuf::from("D:/cc").join("settings.json"));
}

#[test]
fn update_file_writes_only_on_change_and_round_trips() {
    let dir = std::env::temp_dir().join(format!("ipsodynamic-update-{}", std::process::id()));
    let path = dir.join("nested").join("settings.json");
    write_settings_in(&path, &user_settings());

    assert!(update_file(&path, |s| with_ours(s, 47831, "tok")).unwrap(), "first connect writes");
    assert!(!update_file(&path, |s| with_ours(s, 47831, "tok")).unwrap(), "same config: no write");
    assert!(update_file(&path, |s| Ok(without_ours(s))).unwrap());
    assert_eq!(read_settings(&path).unwrap(), user_settings());
    let backups = fs::read_dir(path.parent().unwrap()).unwrap().count() - 1;
    assert!(backups >= 1, "a backup is kept next to the file");
    let _ = fs::remove_dir_all(&dir);
}

fn write_settings_in(path: &Path, value: &Value) {
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    write_settings(path, value).unwrap();
}

#[test]
fn refuses_hook_layouts_it_would_have_to_overwrite() {
    assert!(with_ours(&json!({ "hooks": [] }), 47831, "tok").is_err());
    assert!(with_ours(&json!({ "hooks": { "Stop": "oops" } }), 47831, "tok").is_err());
    assert!(with_ours(&json!({ "hooks": { "OtherEvent": "kept as is" } }), 47831, "tok").is_ok());
}

#[test]
fn reads_files_that_start_with_a_bom() {
    let dir = std::env::temp_dir().join(format!("ipsodynamic-bom-{}", std::process::id()));
    fs::create_dir_all(&dir).unwrap();
    let path = dir.join("settings.json");
    fs::write(&path, "\u{feff}{\"model\":\"opus\"}").unwrap();
    assert_eq!(read_settings(&path).unwrap(), json!({ "model": "opus" }));
    let _ = fs::remove_dir_all(&dir);
}

#[test]
fn keeps_only_the_most_recent_backups_and_never_other_files() {
    let dir = std::env::temp_dir().join(format!("ipsodynamic-backups-{}", std::process::id()));
    fs::create_dir_all(&dir).unwrap();
    let path = dir.join("settings.json");
    fs::write(dir.join("my-notes.bak"), "mine").unwrap();
    write_settings(&path, &json!({})).unwrap();
    for _ in 0..8 {
        backup(&path).unwrap();
    }
    let names: Vec<String> = fs::read_dir(&dir).unwrap().map(|e| e.unwrap().file_name().into_string().unwrap()).collect();
    let ours = names.iter().filter(|n| n.starts_with("settings.json.ipsodynamic-")).count();
    assert_eq!(ours, 5);
    assert!(names.contains(&"my-notes.bak".to_string()));
    let _ = fs::remove_dir_all(&dir);
}
