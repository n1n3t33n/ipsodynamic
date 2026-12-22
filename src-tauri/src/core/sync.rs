//! Mutex access that survives a panicked holder: a poisoned lock only means another
//! thread panicked mid-update, and our guarded values are plain snapshots, so they stay usable.

use std::sync::{Mutex, MutexGuard};

pub fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}
