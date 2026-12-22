use super::*;

fn note(app: &str, id: u32, created_ms: u64) -> RawNotification {
    RawNotification {
        id,
        app_key: format!("{app}.key"),
        app_name: app.to_owned(),
        title: Some(format!("Titre {id}")),
        body: Some(format!("Message secret {id}")),
        created_ms,
    }
}

fn following(apps: &[&str]) -> NotificationSettings {
    apps.iter().fold(NotificationSettings::default(), |s, app| s.with_app_toggled(&format!("{app}.key"), app))
}

#[test]
fn follows_no_app_by_default_and_shows_full_detail() {
    let settings = NotificationSettings::default();
    assert_eq!(settings.detail, Detail::Full);
    assert!(settings.followed_apps.is_empty());
    assert!(state(&[note("Discord", 1, 10)], &settings).items.is_empty());
}

#[test]
fn toggles_followed_apps() {
    let settings = following(&["Discord"]);
    assert!(settings.follows("Discord.key"));
    assert!(!settings.with_app_toggled("Discord.key", "Discord").follows("Discord.key"));
}

#[test]
fn reads_and_writes_settings_from_the_config() {
    let settings = following(&["Teams"]).with_detail(Detail::AppOnly);
    assert_eq!(NotificationSettings::from_value(Some(&settings.to_value())), settings);
    let value = serde_json::json!({ "detail": "title" });
    assert_eq!(NotificationSettings::from_value(Some(&value)).detail, Detail::Title);
    assert_eq!(NotificationSettings::from_value(Some(&serde_json::json!(42))), NotificationSettings::default());
    assert_eq!(NotificationSettings::from_value(None), NotificationSettings::default());
}

#[test]
fn never_lets_hidden_content_out() {
    let raw = note("Discord", 1, 10);
    let full = view(&raw, Detail::Full);
    assert_eq!((full.title.as_deref(), full.body.as_deref()), (Some("Titre 1"), Some("Message secret 1")));
    let title = view(&raw, Detail::Title);
    assert_eq!((title.title.as_deref(), title.body), (Some("Titre 1"), None));
    let app = view(&raw, Detail::AppOnly);
    assert_eq!((app.app.as_str(), app.title, app.body), ("Discord", None, None));
}

#[test]
fn splits_toast_texts_into_title_and_body() {
    let texts = |v: &[&str]| v.iter().map(|s| s.to_string()).collect::<Vec<_>>();
    assert_eq!(split_texts(&texts(&["Alice", "Salut", "ça va ?"])), (Some("Alice".into()), Some("Salut ça va ?".into())));
    assert_eq!(split_texts(&texts(&["  ", "Seul"])), (Some("Seul".into()), None));
    assert_eq!(split_texts(&[]), (None, None));
}

#[test]
fn clips_long_texts_to_one_line() {
    let mut raw = note("App", 1, 1);
    raw.body = Some(format!("ligne 1\nligne 2 {}", "x".repeat(500)));
    let body = view(&raw, Detail::Full).body.unwrap();
    assert!(!body.contains('\n'));
    assert!(body.ends_with('…') && body.chars().count() <= 161);
    raw.app_name = "   ".into();
    assert_eq!(view(&raw, Detail::Full).app, "Application");
}

#[test]
fn shows_followed_apps_newest_first_and_bounded() {
    let mut batch: Vec<RawNotification> = (0..6).map(|i| note("Discord", i, u64::from(i) * 10)).collect();
    batch.push(note("Spam", 99, 1_000));
    let shown = state(&batch, &following(&["Discord"]));
    assert_eq!(shown.items.len(), MAX_VISIBLE);
    assert_eq!(shown.items[0].title.as_deref(), Some("Titre 5"));
    assert!(shown.items.iter().all(|n| n.app == "Discord"));
    assert_eq!((shown.active, shown.followed_count), (true, 1));
}

#[test]
fn spots_new_notifications_after_the_first_reading() {
    let first = vec![note("A", 1, 1), note("B", 2, 2)];
    let (tracker, fresh) = Tracker::default().observe(&first);
    assert!(fresh.is_empty(), "what was already there is not new");
    let second = vec![note("A", 1, 1), note("B", 2, 2), note("A", 3, 3)];
    let (tracker, fresh) = tracker.observe(&second);
    assert_eq!(fresh, vec![note("A", 3, 3)]);
    let (_, fresh) = tracker.observe(&second);
    assert!(fresh.is_empty(), "a notification is new only once");
}

#[test]
fn same_id_in_two_apps_are_different_notifications() {
    let (tracker, _) = Tracker::default().observe(&[note("A", 1, 1)]);
    let (_, fresh) = tracker.observe(&[note("A", 1, 1), note("B", 1, 2)]);
    assert_eq!(fresh.len(), 1);
    assert_eq!(apps_in(&[note("A", 1, 1), note("B", 1, 2)]).len(), 2);
}
