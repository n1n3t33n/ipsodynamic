//! Bundles the shelf into one ZIP in the Downloads folder. The archive is always a new file
//! (an existing name gets " (2)", never an overwrite); the dropped files are only read.

use std::fs::{self, File, OpenOptions};
use std::io::{self, ErrorKind};
use std::path::{Path, PathBuf};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipWriter};

/// Bounds so a dropped drive root cannot keep the island busy for hours.
pub const MAX_FILES: usize = 10_000;
pub const MAX_BYTES: u64 = 8 * 1024 * 1024 * 1024;
const BASE_NAME: &str = "Dépôt";
const MAX_ATTEMPTS: usize = 99;

/// "2026-12-26": the day the UI sends for the archive's name.
pub fn valid_day(day: &str) -> bool {
    day.len() == 10 && day.char_indices().all(|(i, c)| if i == 4 || i == 7 { c == '-' } else { c.is_ascii_digit() })
}

pub fn archive_name(day: &str, attempt: usize) -> String {
    if attempt <= 1 { format!("{BASE_NAME} {day}.zip") } else { format!("{BASE_NAME} {day} ({attempt}).zip") }
}

/// Top-level names in the archive, made unique: two "notes.txt" become "notes.txt" and
/// "notes (2).txt".
pub fn unique_names(names: &[String]) -> Vec<String> {
    let mut taken: Vec<String> = Vec::new();
    for name in names {
        let (stem, ext) = match name.rsplit_once('.') {
            Some((stem, ext)) if !stem.is_empty() => (stem, format!(".{ext}")),
            _ => (name.as_str(), String::new()),
        };
        let mut candidate = name.clone();
        let mut n = 2;
        while taken.iter().any(|t| t.eq_ignore_ascii_case(&candidate)) {
            candidate = format!("{stem} ({n}){ext}");
            n += 1;
        }
        taken.push(candidate);
    }
    taken
}

/// Characters a ZIP entry name must not carry (separators come from the walk itself).
fn entry_part(name: &str) -> String {
    name.chars().map(|c| if matches!(c, '/' | '\\' | ':') || c.is_control() { '_' } else { c }).collect()
}

/// Creates the first free `Dépôt <day>.zip` in `folder`.
fn create_archive(folder: &Path, day: &str) -> Result<(File, PathBuf), String> {
    for attempt in 1..=MAX_ATTEMPTS {
        let path = folder.join(archive_name(day, attempt));
        match OpenOptions::new().write(true).create_new(true).open(&path) {
            Ok(file) => return Ok((file, path)),
            Err(e) if e.kind() == ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(format!("cannot create the archive: {e}")),
        }
    }
    Err("too many archives of the same day in Downloads".into())
}

struct Bundle {
    zip: ZipWriter<File>,
    files: usize,
    bytes: u64,
}

impl Bundle {
    fn add_file(&mut self, path: &Path, name: &str) -> Result<(), String> {
        let size = fs::metadata(path).map_err(|e| format!("cannot read {name}: {e}"))?.len();
        self.files += 1;
        self.bytes = self.bytes.saturating_add(size);
        if self.files > MAX_FILES || self.bytes > MAX_BYTES {
            return Err("the shelf is too large for one archive".into());
        }
        let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated).large_file(size > u64::from(u32::MAX));
        self.zip.start_file(name, options).map_err(|e| e.to_string())?;
        let mut source = File::open(path).map_err(|e| format!("cannot read {name}: {e}"))?;
        io::copy(&mut source, &mut self.zip).map_err(|e| format!("cannot write {name}: {e}"))?;
        Ok(())
    }

    /// Adds a folder and what it holds; links are skipped so the walk cannot loop.
    fn add_dir(&mut self, root: &Path, name: &str) -> Result<(), String> {
        let mut pending = vec![(root.to_path_buf(), name.to_owned())];
        while let Some((dir, prefix)) = pending.pop() {
            self.zip.add_directory(format!("{prefix}/"), SimpleFileOptions::default()).map_err(|e| e.to_string())?;
            let entries = fs::read_dir(&dir).map_err(|e| format!("cannot open {prefix}: {e}"))?;
            for entry in entries.flatten() {
                let Ok(kind) = entry.file_type() else { continue };
                let child = format!("{prefix}/{}", entry_part(&entry.file_name().to_string_lossy()));
                if kind.is_dir() {
                    pending.push((entry.path(), child));
                } else if kind.is_file() {
                    self.add_file(&entry.path(), &child)?;
                }
            }
        }
        Ok(())
    }
}

/// Writes the items (path, is folder) into a new archive in `folder`, and returns its path.
/// A failure removes the half-written archive.
pub fn bundle(items: &[(PathBuf, bool)], folder: &Path, day: &str) -> Result<PathBuf, String> {
    if items.is_empty() {
        return Err("the shelf is empty".into());
    }
    if !valid_day(day) {
        return Err("invalid day".into());
    }
    let names: Vec<String> = items.iter().map(|(path, _)| entry_part(&super::model::display_name(path))).collect();
    let (file, path) = create_archive(folder, day)?;
    let mut bundle = Bundle { zip: ZipWriter::new(file), files: 0, bytes: 0 };
    let written = items.iter().zip(unique_names(&names)).try_for_each(|((source, is_dir), name)| {
        if *is_dir { bundle.add_dir(source, &name) } else { bundle.add_file(source, &name) }
    });
    let finished = written.and_then(|()| bundle.zip.finish().map(drop).map_err(|e| e.to_string()));
    if let Err(e) = finished {
        let _ = fs::remove_file(&path);
        return Err(e);
    }
    Ok(path)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Read;

    fn scratch(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("ipsodynamic-archive-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn names_are_unique_and_days_checked() {
        let names = ["notes.txt", "Notes.txt", "photos", "photos"].map(String::from);
        assert_eq!(unique_names(&names), ["notes.txt", "Notes (2).txt", "photos", "photos (2)"]);
        assert_eq!(archive_name("2026-12-26", 1), "Dépôt 2026-12-26.zip");
        assert_eq!(archive_name("2026-12-26", 3), "Dépôt 2026-12-26 (3).zip");
        assert!(valid_day("2026-12-26"));
        assert!(!valid_day("2026/12/26") && !valid_day("../../x") && !valid_day(""));
    }

    #[test]
    fn bundles_files_and_folders_without_overwriting() {
        let dir = scratch("bundle");
        let (source, out) = (dir.join("source"), dir.join("out"));
        fs::create_dir_all(source.join("folder/inner")).unwrap();
        fs::create_dir_all(&out).unwrap();
        fs::write(source.join("a.txt"), b"hello").unwrap();
        fs::write(source.join("folder/inner/b.txt"), b"world").unwrap();
        let items = vec![(source.join("a.txt"), false), (source.join("folder"), true)];

        let first = bundle(&items, &out, "2026-12-26").unwrap();
        let second = bundle(&items, &out, "2026-12-26").unwrap();
        assert_ne!(first, second);
        assert!(second.ends_with("Dépôt 2026-12-26 (2).zip"));

        let mut archive = zip::ZipArchive::new(File::open(&first).unwrap()).unwrap();
        let mut text = String::new();
        archive.by_name("folder/inner/b.txt").unwrap().read_to_string(&mut text).unwrap();
        assert_eq!(text, "world");
        assert!(archive.by_name("a.txt").is_ok());
        assert_eq!(fs::read(source.join("a.txt")).unwrap(), b"hello");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn a_failure_leaves_no_archive() {
        let dir = scratch("failure");
        let items = vec![(dir.join("missing.txt"), false)];
        assert!(bundle(&items, &dir, "2026-12-26").is_err());
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 0);
        let _ = fs::remove_dir_all(&dir);
    }
}
