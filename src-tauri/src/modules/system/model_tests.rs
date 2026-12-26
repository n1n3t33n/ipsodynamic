use super::*;

fn state(volume: Option<(u8, bool)>, brightness: Option<u8>) -> SystemState {
    SystemState {
        volume: volume.map(|(percent, muted)| Volume { percent, muted }),
        brightness,
        ..SystemState::default()
    }
}

#[test]
fn converts_volume_levels_both_ways() {
    assert_eq!(scalar_to_percent(0.0), 0);
    assert_eq!(scalar_to_percent(0.456), 46);
    assert_eq!(scalar_to_percent(1.5), 100);
    assert_eq!(scalar_to_percent(-1.0), 0);
    assert_eq!(scalar_to_percent(f32::NAN), 0);
    assert_eq!(percent_to_scalar(50), 0.5);
    assert_eq!(percent_to_scalar(250), 1.0);
}

#[test]
fn reads_battery_status() {
    assert_eq!(battery_from_raw(1, 8, 80), Some(Battery { percent: 80, charging: true, plugged: true, health: None }));
    assert_eq!(battery_from_raw(0, 1, 42), Some(Battery { percent: 42, charging: false, plugged: false, health: None }));
    assert_eq!(battery_from_raw(1, 128, 255), None, "desktop without battery");
    assert_eq!(battery_from_raw(1, 255, 50), None, "unknown status");
    assert_eq!(battery_from_raw(0, 1, 255), None, "unknown percentage");
}

#[test]
fn decodes_ssids() {
    let mut raw = [0u8; 32];
    raw[..6].copy_from_slice(b"MaBox ");
    assert_eq!(ssid_from_bytes(&raw, 6).as_deref(), Some("MaBox"));
    assert_eq!(ssid_from_bytes(&raw, 0), None);
    assert_eq!(ssid_from_bytes(&raw, 999).map(|s| s.len()), Some(5), "length is capped to 32 bytes");
    assert_eq!(ssid_from_bytes(&[0xFF, 0xFE], 2).as_deref(), Some("\u{FFFD}\u{FFFD}"));
}

#[test]
fn shows_the_osd_only_on_real_changes() {
    let base = state(Some((40, false)), Some(70));
    assert_eq!(osd_for(&SystemState::default(), &base), None, "first reading");
    assert_eq!(osd_for(&base, &base), None);
    assert_eq!(
        osd_for(&base, &state(Some((45, false)), Some(70))),
        Some(Osd { kind: OsdKind::Volume, percent: 45, muted: false })
    );
    assert_eq!(
        osd_for(&base, &state(Some((40, true)), Some(70))),
        Some(Osd { kind: OsdKind::Volume, percent: 40, muted: true })
    );
    assert_eq!(
        osd_for(&base, &state(Some((40, false)), Some(60))),
        Some(Osd { kind: OsdKind::Brightness, percent: 60, muted: false })
    );
    assert_eq!(osd_for(&base, &state(None, Some(70))), None, "device lost is not a change to show");
}

#[test]
fn actions_are_a_closed_set() {
    let parse = |s: &str| serde_json::from_str::<SystemAction>(s);
    assert_eq!(parse(r#"{"type":"setVolume","percent":30}"#).unwrap(), SystemAction::SetVolume { percent: 30 });
    assert_eq!(parse(r#"{"type":"toggleMute"}"#).unwrap(), SystemAction::ToggleMute);
    assert_eq!(parse(r#"{"type":"stepVolume","delta":-5}"#).unwrap(), SystemAction::StepVolume { delta: -5 });
    assert!(parse(r#"{"type":"setVolume","percent":300}"#).is_err(), "u8 overflow rejected");
    assert!(parse(r#"{"type":"shutdown"}"#).is_err());
}

#[test]
fn steps_volume_within_bounds() {
    assert_eq!(stepped_percent(50, 5), 55);
    assert_eq!(stepped_percent(98, 5), 100);
    assert_eq!(stepped_percent(3, -5), 0);
}
