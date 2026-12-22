use super::*;

fn texts(history: &History) -> Vec<&str> {
    history.entries().iter().map(|e| e.text.as_str()).collect()
}

#[test]
fn keeps_newest_first() {
    let h = History::default().with_copy("un", 1).unwrap();
    let h = h.with_copy("deux", 2).unwrap().with_copy("trois", 3).unwrap();
    assert_eq!(texts(&h), ["trois", "deux", "un"]);
}

#[test]
fn moves_a_repeated_copy_to_the_top_and_keeps_its_id() {
    let h = History::default().with_copy("a", 1).unwrap().with_copy("b", 2).unwrap();
    let id_a = h.entries()[1].id;
    let h = h.with_copy("a", 3).unwrap();
    assert_eq!(texts(&h), ["a", "b"]);
    assert_eq!(h.entries()[0].id, id_a);
    assert_eq!(h.entries()[0].copied_ms, 3);
    assert_eq!(h.with_copy("a", 4), None, "same text as the newest entry changes nothing");
}

#[test]
fn ignores_blank_and_huge_copies() {
    let h = History::default();
    assert_eq!(h.with_copy("   \n\t", 1), None);
    assert_eq!(h.with_copy(&"x".repeat(MAX_TEXT_CHARS + 1), 1), None);
    assert!(h.with_copy(&"x".repeat(MAX_TEXT_CHARS), 1).is_some());
}

#[test]
fn stays_bounded() {
    let h = (0..MAX_ENTRIES + 5).fold(History::default(), |h, i| h.with_copy(&format!("t{i}"), i as u64).unwrap());
    assert_eq!(h.entries().len(), MAX_ENTRIES);
    assert_eq!(h.entries()[0].text, format!("t{}", MAX_ENTRIES + 4));
}

#[test]
fn removes_and_clears_without_reusing_ids() {
    let h = History::default().with_copy("a", 1).unwrap().with_copy("b", 2).unwrap();
    let id_b = h.entries()[0].id;
    let without_b = h.without(id_b);
    assert_eq!(texts(&without_b), ["a"]);
    assert!(without_b.find(id_b).is_none());
    let fresh = h.cleared().with_copy("c", 3).unwrap();
    assert!(fresh.entries()[0].id > id_b, "a cleared history never reuses an id");
}

#[test]
fn builds_one_line_previews() {
    assert_eq!(preview("  hello \n  world\t!"), "hello world !");
    let long = "mot ".repeat(100);
    let p = preview(&long);
    assert!(p.ends_with('…'));
    assert!(p.chars().count() <= 121);
    let h = History::default().with_copy("l1\nl2\nl3", 7).unwrap();
    let view = &h.previews()[0];
    assert_eq!((view.lines, view.chars, view.copied_ms), (3, 8, 7));
}

#[test]
fn respects_the_history_opt_out_flag() {
    assert!(history_allowed(None));
    assert!(history_allowed(Some(&1u32.to_le_bytes())));
    assert!(!history_allowed(Some(&0u32.to_le_bytes())));
    assert!(!history_allowed(Some(&[1, 0])), "unreadable flag → refused");
}
