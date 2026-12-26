//! Pure shelf: files and folders dropped on the island, kept by path only
//! (never moved or changed; read only to bundle them in a ZIP). Newest first, no duplicates, bounded.

use serde::Serialize;
use std::path::{Path, PathBuf};

pub const MAX_ITEMS: usize = 12;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ShelfItem {
    pub id: u64,
    pub path: PathBuf,
    pub is_dir: bool,
}

/// What the UI sees: no full path, just a name.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShelfView {
    pub id: u64,
    pub name: String,
    pub is_dir: bool,
    pub missing: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Dropped {
    pub path: PathBuf,
    pub is_dir: bool,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Shelf {
    items: Vec<ShelfItem>,
    next_id: u64,
}

/// File or folder name; the whole path for a drive root such as `D:\`.
pub fn display_name(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| path.display().to_string())
}

impl Shelf {
    #[cfg(test)]
    pub fn items(&self) -> &[ShelfItem] {
        &self.items
    }

    pub fn find(&self, id: u64) -> Option<&ShelfItem> {
        self.items.iter().find(|i| i.id == id)
    }

    /// New shelf with the dropped batch on top (in drop order). Relative paths are
    /// ignored; a path already on the shelf moves up and keeps its id.
    pub fn with_dropped(&self, dropped: &[Dropped]) -> Shelf {
        let mut next_id = self.next_id;
        let mut batch: Vec<ShelfItem> = Vec::new();
        for drop in dropped.iter().filter(|d| d.path.is_absolute()) {
            if batch.iter().any(|i| i.path == drop.path) {
                continue;
            }
            let id = self.items.iter().find(|i| i.path == drop.path).map(|i| i.id).unwrap_or_else(|| {
                next_id += 1;
                next_id - 1
            });
            batch.push(ShelfItem { id, path: drop.path.clone(), is_dir: drop.is_dir });
        }
        let rest = self.items.iter().filter(|i| batch.iter().all(|b| b.id != i.id)).cloned();
        let items = batch.iter().cloned().chain(rest).take(MAX_ITEMS).collect();
        Shelf { items, next_id }
    }

    pub fn without(&self, id: u64) -> Shelf {
        Shelf { items: self.items.iter().filter(|i| i.id != id).cloned().collect(), next_id: self.next_id }
    }

    /// Empty shelf that keeps counting ids, so an old id never points at a new file.
    pub fn cleared(&self) -> Shelf {
        Shelf { items: Vec::new(), next_id: self.next_id }
    }

    /// Paths still on the shelf with their kind (true = folder), for the archive.
    pub fn entries(&self) -> Vec<(PathBuf, bool)> {
        self.items.iter().map(|i| (i.path.clone(), i.is_dir)).collect()
    }

    pub fn views(&self, exists: impl Fn(&Path) -> bool) -> Vec<ShelfView> {
        self.items
            .iter()
            .map(|i| ShelfView { id: i.id, name: display_name(&i.path), is_dir: i.is_dir, missing: !exists(&i.path) })
            .collect()
    }
}

#[cfg(test)]
#[path = "model_tests.rs"]
mod tests;
