//! Shelf module: drop files on the island to keep them at hand, then drag them out
//! again (always as a copy: the original is never moved). The list lives in memory; the
//! only file ever written is a ZIP the user asks for, new, in Downloads.

mod archive;
pub mod model;

use crate::core::drop_target::{self, DropTarget};
use crate::core::island_window;
use crate::core::module::IslandModule;
use crate::core::sync::lock;
use model::{Dropped, Shelf, ShelfView};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, DragDropEvent, Emitter, Manager, WindowEvent};

pub const MODULE_ID: &str = "shelf";
pub const ITEMS_EVENT: &str = "shelf:items";
/// true while files are dragged over the island.
pub const HOVER_EVENT: &str = "shelf:hover";


#[derive(Default)]
pub struct ShelfStore {
    shelf: Mutex<Shelf>,
    enabled: AtomicBool,
}

impl ShelfStore {
    pub fn views(&self) -> Vec<ShelfView> {
        lock(&self.shelf).views(|path| path.exists())
    }

    fn publish(&self, app: &AppHandle) {
        if let Err(e) = app.emit(ITEMS_EVENT, self.views()) {
            eprintln!("[shelf] cannot notify the UI: {e}");
        }
    }

    /// Keeps the dropped paths that still exist.
    fn add(&self, app: &AppHandle, paths: &[PathBuf]) {
        let dropped: Vec<Dropped> = paths
            .iter()
            .filter_map(|path| {
                let meta = std::fs::metadata(path).ok()?;
                Some(Dropped { path: path.clone(), is_dir: meta.is_dir() })
            })
            .collect();
        if dropped.is_empty() {
            return;
        }
        {
            let mut shelf = lock(&self.shelf);
            *shelf = shelf.with_dropped(&dropped);
        }
        self.publish(app);
    }

    /// Ctrl+V on the island: the files copied in Explorer join the shelf (none: nothing happens).
    pub fn paste(&self, app: &AppHandle) -> Result<usize, String> {
        let paths = copied_files()?;
        self.add(app, &paths);
        Ok(paths.len())
    }

    pub fn remove(&self, app: &AppHandle, id: u64) {
        {
            let mut shelf = lock(&self.shelf);
            *shelf = shelf.without(id);
        }
        self.publish(app);
    }

    pub fn clear(&self, app: &AppHandle) {
        self.forget();
        self.publish(app);
    }

    fn forget(&self) {
        let mut shelf = lock(&self.shelf);
        *shelf = shelf.cleared();
    }

    /// Bundles what is still on disk into a new ZIP in Downloads, then puts it on the shelf.
    pub fn bundle(&self, app: &AppHandle, day: &str) -> Result<(), String> {
        let items: Vec<(PathBuf, bool)> = lock(&self.shelf).entries().into_iter().filter(|(path, _)| path.exists()).collect();
        let folder = app.path().download_dir().map_err(|e| format!("Downloads folder not found: {e}"))?;
        let archive = archive::bundle(&items, &folder, day)?;
        self.add(app, &[archive]);
        Ok(())
    }

    /// Path of an item that still exists on disk.
    pub fn existing_path(&self, id: u64) -> Result<PathBuf, String> {
        let path = lock(&self.shelf).find(id).map(|i| i.path.clone()).ok_or("this item is no longer on the shelf")?;
        if path.exists() { Ok(path) } else { Err("this file was moved or deleted".into()) }
    }

    fn on_window_event(&self, app: &AppHandle, event: &WindowEvent) {
        // While the apps page is open, a drop pins an app instead (`core::drop_target`).
        if !self.enabled.load(Ordering::Relaxed) || drop_target::current(app) != DropTarget::Shelf {
            return;
        }
        let WindowEvent::DragDrop(drag) = event else { return };
        let hover = |on: bool| {
            if let Err(e) = app.emit(HOVER_EVENT, on) {
                eprintln!("[shelf] cannot notify the UI: {e}");
            }
        };
        match drag {
            DragDropEvent::Enter { .. } => hover(true),
            DragDropEvent::Leave => hover(false),
            DragDropEvent::Drop { paths, .. } => {
                hover(false);
                self.add(app, paths);
            }
            _ => {}
        }
    }
}

/// Files and folders copied to the clipboard (Ctrl+C in Explorer). Only read: nothing changes.
#[cfg(windows)]
fn copied_files() -> Result<Vec<PathBuf>, String> {
    use clipboard_win::{formats, raw, Clipboard};
    const OPEN_ATTEMPTS: usize = 10;
    let _open = Clipboard::new_attempts(OPEN_ATTEMPTS).map_err(|e| format!("clipboard busy: {e}"))?;
    if !raw::is_format_avail(formats::CF_HDROP) {
        return Ok(Vec::new());
    }
    let mut names = Vec::new();
    raw::get_file_list(&mut names).map_err(|e| format!("cannot read the copied files: {e}"))?;
    Ok(names.into_iter().map(PathBuf::from).collect())
}

#[cfg(not(windows))]
fn copied_files() -> Result<Vec<PathBuf>, String> {
    Ok(Vec::new())
}

/// Starts a native drag of `path` out of the island, as a copy. Runs on the UI thread.
#[cfg(windows)]
pub fn drag_out(app: &AppHandle, path: PathBuf) -> Result<(), String> {
    const DRAG_ICON: &[u8] = include_bytes!("../../../icons/32x32.png");
    let window = island_window::window(app)?;
    app.run_on_main_thread(move || {
        let options = drag::Options { mode: drag::DragMode::Copy, ..Default::default() };
        let icon = drag::Image::Raw(DRAG_ICON.to_vec());
        if let Err(e) = drag::start_drag(&window, drag::DragItem::Files(vec![path]), icon, |_, _| {}, options) {
            eprintln!("[shelf] drag failed: {e}");
        }
    })
    .map_err(|e| format!("cannot start the drag: {e}"))
}

#[cfg(not(windows))]
pub fn drag_out(_: &AppHandle, _: PathBuf) -> Result<(), String> {
    Err("dragging out is only available on Windows".into())
}

#[derive(Default)]
pub struct ShelfModule {
    listening: AtomicBool,
    store: Arc<ShelfStore>,
}

impl IslandModule for ShelfModule {
    fn id(&self) -> &'static str {
        MODULE_ID
    }

    fn label(&self) -> &'static str {
        "Étagère de fichiers"
    }

    fn start(&self, app: &AppHandle) -> Result<(), String> {
        if app.try_state::<Arc<ShelfStore>>().is_none() {
            app.manage(self.store.clone());
        }
        // Window listeners cannot be removed: install once, gate with `enabled`.
        // File drops only reach a window created visible (tauri.conf.json "visible": true):
        // wry registers its drop target when the webview is built, and that silently fails
        // on a hidden window (see tauri-apps/tauri#14643).
        if !self.listening.swap(true, Ordering::SeqCst) {
            let window = island_window::window(app)?;
            let (handle, store) = (app.clone(), self.store.clone());
            window.on_window_event(move |event| store.on_window_event(&handle, event));
        }
        self.store.enabled.store(true, Ordering::Relaxed);
        Ok(())
    }

    /// Switching off (or quitting) empties the shelf; files on disk are untouched.
    fn stop(&self) {
        self.store.enabled.store(false, Ordering::Relaxed);
        self.store.forget();
    }

    fn deactivate(&self, app: &AppHandle) -> Result<(), String> {
        self.store.clear(app);
        Ok(())
    }
}
