//! Windows clipboard access: change counter, text reading with the opt-out conventions
//! used by password managers, and writing text back.

use super::history::{self, MAX_TEXT_CHARS};
use clipboard_win::{formats, raw, Clipboard};

const OPEN_ATTEMPTS: usize = 10;
/// Formats whose mere presence means "do not record this copy".
const SKIP_FORMATS: [&str; 2] = ["ExcludeClipboardContentFromMonitorProcessing", "Clipboard Viewer Ignore"];
const HISTORY_FLAG_FORMAT: &str = "CanIncludeInClipboardHistory";
/// UTF-16 bytes, plus the terminating NUL.
const MAX_TEXT_BYTES: usize = (MAX_TEXT_CHARS + 1) * 2;

/// Changes every time any app writes to the clipboard.
pub fn sequence() -> Option<u32> {
    raw::seq_num().map(|n| n.get())
}

fn format_present(name: &str) -> Option<u32> {
    raw::register_format(name).map(|f| f.get()).filter(|f| raw::is_format_avail(*f))
}

/// Must be called while the clipboard is open.
fn opted_out() -> bool {
    if SKIP_FORMATS.iter().any(|name| format_present(name).is_some()) {
        return true;
    }
    let Some(flag_format) = format_present(HISTORY_FLAG_FORMAT) else {
        return false;
    };
    let mut flag = Vec::new();
    let read = raw::get_vec(flag_format, &mut flag).ok().map(|_| flag.as_slice());
    !history::history_allowed(Some(read.unwrap_or(&[])))
}

/// The copied text, or None when it is not text, too big, or opted out.
pub fn read_text() -> Result<Option<String>, String> {
    let _open = Clipboard::new_attempts(OPEN_ATTEMPTS).map_err(|e| format!("clipboard busy: {e}"))?;
    if opted_out() || !raw::is_format_avail(formats::CF_UNICODETEXT) {
        return Ok(None);
    }
    if raw::size(formats::CF_UNICODETEXT).is_some_and(|size| size.get() > MAX_TEXT_BYTES) {
        return Ok(None);
    }
    let mut bytes = Vec::new();
    raw::get_string(&mut bytes).map_err(|e| format!("cannot read text: {e}"))?;
    Ok(Some(String::from_utf8_lossy(&bytes).into_owned()))
}

pub fn write_text(text: &str) -> Result<(), String> {
    clipboard_win::set_clipboard_string(text).map_err(|e| format!("cannot write the clipboard: {e}"))
}
