//! Volume mixer: the audio sessions of the default output, grouped by program (Core Audio).
//! Read on demand while the mixer is open; COM objects stay on the system worker thread.

use super::metrics;
use super::model::{self, AppAudio};
use std::collections::HashMap;
use std::path::PathBuf;
use windows::core::{Interface, HSTRING, PCWSTR, PWSTR};
use windows::Win32::Foundation::{CloseHandle, S_OK};
use windows::Win32::Media::Audio::{
    eConsole, eRender, AudioSessionStateActive, AudioSessionStateExpired, IAudioSessionControl2, IAudioSessionManager2,
    IMMDeviceEnumerator, ISimpleAudioVolume, MMDeviceEnumerator,
};
use windows::Win32::Storage::FileSystem::{GetFileVersionInfoSizeW, GetFileVersionInfoW, VerQueryValueW};
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_ALL};
use windows::Win32::System::Threading::{OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION};

pub const SYSTEM_SOUNDS_ID: &str = "system";
const SYSTEM_SOUNDS_NAME: &str = "Sons système";
/// A program with more sessions than this is still one row; the cap only bounds the work.
const MAX_SESSIONS: i32 = 64;

fn err(e: windows::core::Error) -> String {
    e.message().to_string()
}

struct Session {
    id: String,
    name: String,
    volume: ISimpleAudioVolume,
    active: bool,
}

/// Program paths and names by process id, and icons by program, so each is looked up once.
#[derive(Default)]
pub struct Mixer {
    names: HashMap<u32, Option<(String, String)>>,
    icons: HashMap<String, Option<String>>,
}

impl Mixer {
    /// `with_icons`: also the programs' own icons ("real icons" option of the mixer).
    pub fn apps(&mut self, with_icons: bool) -> Result<Vec<AppAudio>, String> {
        let mut apps: Vec<AppAudio> = Vec::new();
        for session in self.sessions()? {
            let (percent, muted) = unsafe {
                let level = session.volume.GetMasterVolume().map_err(err)?;
                (model::scalar_to_percent(level), session.volume.GetMute().map_err(err)?.as_bool())
            };
            match apps.iter_mut().find(|a| a.id == session.id) {
                Some(app) => app.active |= session.active,
                None => apps.push(AppAudio { id: session.id, name: session.name, percent, muted, active: session.active, icon: None }),
            }
        }
        // Playing apps first, then by name; Windows sounds last.
        apps.sort_by_key(|a| (a.id == SYSTEM_SOUNDS_ID, !a.active, a.name.to_lowercase()));
        if with_icons {
            self.read_missing_icons(&apps);
            for app in &mut apps {
                app.icon = self.icons.get(&app.id).cloned().flatten();
            }
        }
        Ok(apps)
    }

    /// Reads the icons not seen yet (Windows sounds have none: the UI draws its glyph).
    fn read_missing_icons(&mut self, apps: &[AppAudio]) {
        let missing: Vec<PathBuf> =
            apps.iter().filter(|a| a.id != SYSTEM_SOUNDS_ID && !self.icons.contains_key(&a.id)).map(|a| PathBuf::from(&a.id)).collect();
        for (path, icon) in crate::modules::shortcuts::icons::file_icons(missing) {
            self.icons.insert(metrics::program_id(&path), icon);
        }
    }

    /// Applies to every session of the program (a browser can open several).
    pub fn set_percent(&mut self, id: &str, percent: u8) -> Result<(), String> {
        self.each(id, |v| unsafe { v.SetMasterVolume(model::percent_to_scalar(percent), std::ptr::null()) })
    }

    pub fn toggle_mute(&mut self, id: &str) -> Result<(), String> {
        let sessions = self.matching(id)?;
        let first = sessions.first().ok_or("no audio session for this app")?;
        let muted = unsafe { first.volume.GetMute().map_err(err)?.as_bool() };
        sessions.iter().try_for_each(|s| unsafe { s.volume.SetMute(!muted, std::ptr::null()).map_err(err) })
    }

    fn each(&mut self, id: &str, apply: impl Fn(&ISimpleAudioVolume) -> windows::core::Result<()>) -> Result<(), String> {
        let sessions = self.matching(id)?;
        if sessions.is_empty() {
            return Err("no audio session for this app".to_owned());
        }
        sessions.iter().try_for_each(|s| apply(&s.volume).map_err(err))
    }

    fn matching(&mut self, id: &str) -> Result<Vec<Session>, String> {
        Ok(self.sessions()?.into_iter().filter(|s| s.id == id).collect())
    }

    fn sessions(&mut self) -> Result<Vec<Session>, String> {
        unsafe {
            let devices: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).map_err(err)?;
            let device = devices.GetDefaultAudioEndpoint(eRender, eConsole).map_err(err)?;
            let manager = device.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None).map_err(err)?;
            let list = manager.GetSessionEnumerator().map_err(err)?;
            let count = list.GetCount().map_err(err)?.min(MAX_SESSIONS);
            let mut sessions = Vec::new();
            for index in 0..count {
                let Ok(control) = list.GetSession(index) else { continue };
                let Ok(control) = control.cast::<IAudioSessionControl2>() else { continue };
                let state = control.GetState().unwrap_or(AudioSessionStateExpired);
                if state == AudioSessionStateExpired {
                    continue;
                }
                let Ok(volume) = control.cast::<ISimpleAudioVolume>() else { continue };
                let identity = if control.IsSystemSoundsSession() == S_OK {
                    Some((SYSTEM_SOUNDS_ID.to_owned(), SYSTEM_SOUNDS_NAME.to_owned()))
                } else {
                    control.GetProcessId().ok().and_then(|pid| self.program(pid))
                };
                if let Some((id, name)) = identity {
                    sessions.push(Session { id, name, volume, active: state == AudioSessionStateActive });
                }
            }
            Ok(sessions)
        }
    }

    fn program(&mut self, pid: u32) -> Option<(String, String)> {
        self.names
            .entry(pid)
            .or_insert_with(|| {
                let path = process_path(pid)?;
                let description = file_description(&path);
                Some((metrics::program_id(&path), metrics::program_name(&path, description.as_deref())))
            })
            .clone()
    }
}

fn process_path(pid: u32) -> Option<PathBuf> {
    unsafe {
        let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut buffer = [0u16; 1024];
        let mut size = buffer.len() as u32;
        let result = QueryFullProcessImageNameW(process, PROCESS_NAME_WIN32, PWSTR(buffer.as_mut_ptr()), &mut size);
        let _ = CloseHandle(process);
        result.ok()?;
        Some(PathBuf::from(String::from_utf16_lossy(&buffer[..size as usize])))
    }
}

/// The program's "FileDescription" (its display name in Task Manager), in its first language.
pub(super) fn file_description(path: &std::path::Path) -> Option<String> {
    let file = HSTRING::from(path.as_os_str());
    unsafe {
        let size = GetFileVersionInfoSizeW(&file, None);
        if size == 0 {
            return None;
        }
        let mut data = vec![0u8; size as usize];
        GetFileVersionInfoW(&file, None, size, data.as_mut_ptr().cast()).ok()?;
        let (mut pointer, mut length) = (std::ptr::null_mut(), 0u32);
        let translation = HSTRING::from(r"\VarFileInfo\Translation");
        if !VerQueryValueW(data.as_ptr().cast(), &translation, &mut pointer, &mut length).as_bool() || length < 4 {
            return None;
        }
        let codes = std::slice::from_raw_parts(pointer as *const u16, 2);
        let key = HSTRING::from(format!(r"\StringFileInfo\{:04x}{:04x}\FileDescription", codes[0], codes[1]));
        if !VerQueryValueW(data.as_ptr().cast(), &key, &mut pointer, &mut length).as_bool() || length == 0 {
            return None;
        }
        let text = PCWSTR(pointer as *const u16).to_string().ok()?;
        Some(text)
    }
}
