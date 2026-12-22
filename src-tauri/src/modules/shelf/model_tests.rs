use super::*;

fn file(name: &str) -> Dropped {
    Dropped { path: std::env::temp_dir().join(name), is_dir: false }
}

fn names(shelf: &Shelf) -> Vec<String> {
    shelf.items().iter().map(|i| display_name(&i.path)).collect()
}

#[test]
fn puts_the_newest_batch_on_top_in_drop_order() {
    let shelf = Shelf::default().with_dropped(&[file("a.txt")]);
    let shelf = shelf.with_dropped(&[file("b.txt"), file("c.txt")]);
    assert_eq!(names(&shelf), ["b.txt", "c.txt", "a.txt"]);
}

#[test]
fn moves_a_dropped_again_file_up_and_keeps_its_id() {
    let shelf = Shelf::default().with_dropped(&[file("a.txt"), file("b.txt")]);
    let id_b = shelf.items()[1].id;
    let shelf = shelf.with_dropped(&[file("b.txt"), file("b.txt")]);
    assert_eq!(names(&shelf), ["b.txt", "a.txt"]);
    assert_eq!(shelf.items()[0].id, id_b);
}

#[test]
fn ignores_relative_paths() {
    let relative = Dropped { path: PathBuf::from("relative.txt"), is_dir: false };
    assert!(Shelf::default().with_dropped(&[relative]).items().is_empty());
}

#[test]
fn stays_bounded() {
    let many: Vec<Dropped> = (0..MAX_ITEMS + 3).map(|i| file(&format!("f{i}"))).collect();
    let shelf = Shelf::default().with_dropped(&many);
    assert_eq!(shelf.items().len(), MAX_ITEMS);
    assert_eq!(names(&shelf)[0], "f0");
}

#[test]
fn removes_and_clears_without_reusing_ids() {
    let shelf = Shelf::default().with_dropped(&[file("a.txt"), file("b.txt")]);
    let id_a = shelf.items()[0].id;
    assert_eq!(names(&shelf.without(id_a)), ["b.txt"]);
    assert!(shelf.without(id_a).find(id_a).is_none());
    let fresh = shelf.cleared().with_dropped(&[file("c.txt")]);
    assert!(fresh.items()[0].id > shelf.items()[1].id);
}

#[test]
fn shows_names_and_missing_files_only() {
    let folder = Dropped { path: std::env::temp_dir().join("Dossier"), is_dir: true };
    let shelf = Shelf::default().with_dropped(&[folder, file("gone.pdf")]);
    let views = shelf.views(|p| !p.ends_with("gone.pdf"));
    assert_eq!(views[0].name, "Dossier");
    assert!(views[0].is_dir && !views[0].missing);
    assert_eq!(views[1].name, "gone.pdf");
    assert!(views[1].missing);
}

#[cfg(windows)]
#[test]
fn names_a_drive_root_by_its_path() {
    assert_eq!(display_name(Path::new("D:\\")), "D:\\");
}
