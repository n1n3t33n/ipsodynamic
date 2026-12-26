use super::*;
use serde_json::json;

fn app(id: &str, target: &str) -> PinnedApp {
    PinnedApp { id: id.into(), label: id.into(), target: target.into() }
}

#[test]
fn classifies_what_may_be_pinned() {
    assert_eq!(classify("https://github.com/x"), Ok(TargetKind::Web));
    assert_eq!(classify("  ms-settings:display "), Ok(TargetKind::Protocol));
    assert_eq!(classify("spotify:"), Ok(TargetKind::Protocol));
    assert_eq!(classify("C:\\Program Files\\App\\app.exe"), Ok(TargetKind::File));
    assert_eq!(classify("D:/Games/game.lnk"), Ok(TargetKind::File));
    assert_eq!(classify(TOOL_EDITOR), Ok(TargetKind::Tool));
}

#[test]
fn refuses_dangerous_or_odd_targets() {
    for bad in ["", "file:///C:/x", "javascript:alert(1)", "JavaScript:x", "ms-msdt:x", "search-ms:query=a", "tool:other", "notes.txt", "https://", "a\nb", "c:"] {
        assert!(classify(bad).is_err(), "{bad:?} should be refused");
    }
}

#[test]
fn derives_a_label_when_none_is_given() {
    assert_eq!(label_for("https://www.youtube.com/watch"), "Youtube");
    assert_eq!(label_for("C:\\Tools\\Figma.exe"), "Figma");
    assert_eq!(label_for("ms-settings:"), "Settings");
    assert_eq!(label_for(TOOL_TERMINAL), "Terminal");
    assert_eq!(label_for("https://a-very-long-site-name-that-goes-on.example"), "A-very-long-site-name-th");
}

#[test]
fn adds_at_the_end_without_duplicates_or_overflow() {
    let apps = vec![app("a", "https://a.example")];
    let next = with_added(&apps, "  Bee ", "https://b.example", "b".into()).unwrap();
    assert_eq!(next.iter().map(|a| a.label.as_str()).collect::<Vec<_>>(), ["a", "Bee"]);
    assert_eq!(apps.len(), 1, "the original list is untouched");
    assert_eq!(with_added(&apps, "", "https://b.example", "b".into()).unwrap()[1].label, "B");
    assert!(with_added(&apps, "x", "HTTPS://A.EXAMPLE", "c".into()).is_err());
    assert!(with_added(&apps, "x", "javascript:x", "c".into()).is_err());
    let full: Vec<_> = (0..MAX_APPS).map(|i| app(&i.to_string(), &format!("https://{i}.example"))).collect();
    assert!(with_added(&full, "x", "https://new.example", "n".into()).is_err());
}

#[test]
fn removes_and_reorders_by_id() {
    let apps = vec![app("a", "https://a.example"), app("b", "https://b.example"), app("c", "https://c.example")];
    assert_eq!(without(&apps, "b").len(), 2);
    let ids = |list: &[PinnedApp]| list.iter().map(|a| a.id.clone()).collect::<Vec<_>>();
    let order = vec!["c".to_owned(), "a".to_owned(), "b".to_owned()];
    assert_eq!(ids(&reordered(&apps, &order).unwrap()), order);
    assert!(reordered(&apps, &["a".to_owned(), "b".to_owned()]).is_err());
    assert!(reordered(&apps, &["a".to_owned(), "a".to_owned(), "b".to_owned()]).is_err());
    assert!(reordered(&apps, &["a".to_owned(), "b".to_owned(), "z".to_owned()]).is_err());
}

fn app_labeled(id: &str, label: &str, target: &str) -> PinnedApp {
    PinnedApp { id: id.into(), label: label.into(), target: target.into() }
}

#[test]
fn starts_with_the_defaults_and_ignores_the_old_folder_settings() {
    assert_eq!(AppsSettings::from_value(None).effective(), default_apps());
    assert_eq!(AppsSettings::from_value(Some(&json!({ "roots": ["D:/code"] }))).effective(), default_apps());
    let saved = json!({ "apps": [{ "id": "x", "label": "X", "target": "https://x.example" }, { "id": "bad", "label": "B", "target": "javascript:1" }] });
    let effective = AppsSettings::from_value(Some(&saved)).effective();
    assert_eq!(effective, vec![app_labeled("x", "X", "https://x.example")]);
    assert!(AppsSettings::from_value(Some(&json!({ "apps": [] }))).effective().is_empty(), "an emptied grid stays empty");
}

#[test]
fn every_preset_is_valid_and_marked_when_pinned() {
    let state = state(&default_apps());
    assert_eq!(state.presets.len(), PRESETS.len());
    assert!(state.presets.iter().take(6).all(|p| p.pinned));
    assert!(state.presets.iter().skip(6).all(|p| !p.pinned));
    assert_eq!(state.apps[0].kind, TargetKind::Tool);
}

#[test]
fn reads_internet_shortcuts() {
    let file = "[InternetShortcut]\r\nURL=https://example.com/page\r\nIconIndex=0\r\n";
    assert_eq!(internet_shortcut_url(file).as_deref(), Some("https://example.com/page"));
    assert_eq!(internet_shortcut_url("[InternetShortcut]\n"), None);
}

#[test]
fn looks_for_vs_code_in_the_usual_places() {
    let local = PathBuf::from("C:/Users/me/AppData/Local");
    let path = vec![PathBuf::from("D:/Tools/VSCode/bin"), PathBuf::from("C:/Windows")];
    let found = editor_candidates(Some(&local), None, &path);
    assert_eq!(found[0], local.join("Programs").join("Microsoft VS Code").join("Code.exe"));
    assert_eq!(found[1], PathBuf::from("D:/Tools/VSCode").join("Code.exe"));
    assert_eq!(found.len(), 2);
}

#[test]
fn options_are_read_apart_from_the_list() {
    let saved = json!({ "realIcons": true, "apps": "not a list" });
    let settings = AppsSettings::from_value(Some(&saved));
    assert!(settings.real_icons, "a broken list does not hide the option");
    assert_eq!(settings.effective(), default_apps());
    assert!(!AppsSettings::from_value(Some(&json!({ "realIcons": "yes" }))).real_icons);
}

#[test]
fn saving_the_list_keeps_the_other_settings() {
    let stored = json!({ "realIcons": true, "columns": 7, "apps": [] });
    let apps = default_apps();
    let next = with_apps(Some(&stored), &apps);
    assert_eq!(next["realIcons"], json!(true));
    assert_eq!(next["columns"], json!(7));
    assert_eq!(AppsSettings::from_value(Some(&next)).effective(), apps);
    assert!(with_apps(Some(&json!("garbage")), &[])["apps"].as_array().is_some_and(Vec::is_empty));
}

#[test]
fn tiles_carry_no_icon_until_one_is_read() {
    let views = state(&default_apps()).apps;
    assert!(views.iter().all(|v| v.icon.is_none()));
    let json = serde_json::to_value(&views[0]).unwrap();
    assert!(json.get("icon").is_none(), "absent, not null");
}
