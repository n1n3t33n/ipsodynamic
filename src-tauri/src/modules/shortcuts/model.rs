//! Pure shortcuts model: which project folders to offer, and where the tools live.
//! The UI only ever receives project names and ids, never paths.

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::path::{Path, PathBuf};

/// Projects shown in the island; the rest of a large folder is left out.
pub const MAX_PROJECTS: usize = 12;
/// Default projects folder, relative to the user's home.
pub const DEFAULT_ROOT: &str = "school/VS_CODE";

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct ShortcutSettings {
    /// Folders whose sub-folders are the projects. Empty = `~/school/VS_CODE`.
    pub roots: Vec<PathBuf>,
}

impl ShortcutSettings {
    /// Settings stored in the config; anything unreadable falls back to the defaults.
    pub fn from_value(value: Option<&Value>) -> Self {
        value.and_then(|v| serde_json::from_value(v.clone()).ok()).unwrap_or_default()
    }

    pub fn effective_roots(&self, home: &Path) -> Vec<PathBuf> {
        if self.roots.is_empty() {
            vec![home.join(DEFAULT_ROOT)]
        } else {
            self.roots.clone()
        }
    }
}

/// A folder entry as listed from disk.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct FolderEntry {
    pub name: String,
    pub path: PathBuf,
    pub is_dir: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Project {
    pub name: String,
    pub path: PathBuf,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectView {
    pub id: usize,
    pub name: String,
}

/// Visible sub-folders, sorted by name (case-insensitive), at most `MAX_PROJECTS`.
pub fn projects_from(entries: Vec<FolderEntry>) -> Vec<Project> {
    let mut projects: Vec<Project> = entries
        .into_iter()
        .filter(|e| e.is_dir && !e.name.starts_with('.') && !e.name.is_empty())
        .map(|e| Project { name: e.name, path: e.path })
        .collect();
    projects.sort_by_key(|p| p.name.to_lowercase());
    projects.truncate(MAX_PROJECTS);
    projects
}

/// What the UI receives: whether the module is on, and the projects by id and name.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShortcutsState {
    pub active: bool,
    pub projects: Vec<ProjectView>,
}

pub fn views(projects: &[Project]) -> Vec<ProjectView> {
    projects.iter().enumerate().map(|(id, p)| ProjectView { id, name: p.name.clone() }).collect()
}

/// Where VS Code may be installed, most likely first: the per-user and machine-wide
/// installs, then next to a `bin\code.cmd` found on PATH.
pub fn editor_candidates(local_app_data: Option<&Path>, program_files: Option<&Path>, path_dirs: &[PathBuf]) -> Vec<PathBuf> {
    let installs = [local_app_data.map(|d| d.join("Programs")), program_files.map(Path::to_path_buf)];
    let mut candidates: Vec<PathBuf> =
        installs.into_iter().flatten().map(|d| d.join("Microsoft VS Code").join("Code.exe")).collect();
    candidates.extend(
        path_dirs
            .iter()
            .filter(|d| d.file_name().is_some_and(|n| n.eq_ignore_ascii_case("bin")))
            .filter_map(|d| d.parent())
            .map(|d| d.join("Code.exe")),
    );
    candidates
}

#[cfg(test)]
mod tests {
    use super::*;

    fn entry(name: &str, is_dir: bool) -> FolderEntry {
        FolderEntry { name: name.into(), path: PathBuf::from("root").join(name), is_dir }
    }

    #[test]
    fn defaults_to_the_school_folder() {
        let home = Path::new("C:/Users/me");
        assert_eq!(ShortcutSettings::default().effective_roots(home), vec![home.join("school/VS_CODE")]);
        let custom = ShortcutSettings { roots: vec![PathBuf::from("D:/code")] };
        assert_eq!(custom.effective_roots(home), vec![PathBuf::from("D:/code")]);
    }

    #[test]
    fn reads_settings_from_the_config() {
        let value = serde_json::json!({ "roots": ["D:/code"] });
        assert_eq!(ShortcutSettings::from_value(Some(&value)).roots, vec![PathBuf::from("D:/code")]);
        assert_eq!(ShortcutSettings::from_value(Some(&serde_json::json!("x"))), ShortcutSettings::default());
    }

    #[test]
    fn keeps_visible_folders_sorted_and_bounded() {
        let entries = vec![entry("perso", true), entry("L1", true), entry(".git", true), entry("notes.txt", false), entry("ECC", true)];
        let names: Vec<String> = projects_from(entries).into_iter().map(|p| p.name).collect();
        assert_eq!(names, ["ECC", "L1", "perso"]);
        let many = (0..30).map(|i| entry(&format!("p{i:02}"), true)).collect();
        assert_eq!(projects_from(many).len(), MAX_PROJECTS);
    }

    #[test]
    fn exposes_ids_and_names_only() {
        let projects = projects_from(vec![entry("b", true), entry("a", true)]);
        let json = serde_json::to_string(&views(&projects)).unwrap();
        assert_eq!(json, r#"[{"id":0,"name":"a"},{"id":1,"name":"b"}]"#);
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
}
