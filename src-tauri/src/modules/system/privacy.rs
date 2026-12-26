//! Camera and microphone in use, like the green and orange dots of a phone.
//! Read only: for each app, Windows records when it last started and stopped using each
//! device (the records behind Settings › Privacy). An app uses it while a start is recorded
//! and no stop yet.

/// More users than this are not listed (the dot already says it all).
pub const MAX_USERS: usize = 6;

/// Which device a record is about (the registry key under the consent store).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Capability {
    Camera,
    Microphone,
}

impl Capability {
    pub fn key(self) -> &'static str {
        match self {
            Capability::Camera => "webcam",
            Capability::Microphone => "microphone",
        }
    }
}

pub fn in_use(start: u64, stop: u64) -> bool {
    start != 0 && stop == 0
}

/// A readable name from the record's key: `C:#Program Files#Zoom#Zoom.exe` gives "Zoom",
/// a packaged `Microsoft.WindowsCamera_8wekyb3d8bbwe` gives "WindowsCamera".
pub fn app_label(key: &str) -> String {
    if key.contains('#') {
        let file = key.rsplit('#').next().unwrap_or(key);
        let stem = file.len().checked_sub(4).filter(|&end| file[end..].eq_ignore_ascii_case(".exe")).map_or(file, |end| &file[..end]);
        return stem.to_owned();
    }
    let family = key.split('_').next().unwrap_or(key);
    let name = family.rsplit('.').next().unwrap_or(family);
    KNOWN_APPS.iter().find(|(id, _)| id.eq_ignore_ascii_case(name)).map_or_else(|| name.trim_end_matches("Desktop").to_owned(), |(_, label)| (*label).to_owned())
}

/// Store apps whose package name reads poorly.
const KNOWN_APPS: [(&str, &str); 8] = [
    ("WindowsCamera", "Caméra"),
    ("WindowsSoundRecorder", "Magnétophone"),
    ("ScreenSketch", "Outil Capture"),
    ("MSTeams", "Teams"),
    ("WhatsAppDesktop", "WhatsApp"),
    ("SpotifyMusic", "Spotify"),
    ("immersivecontrolpanel", "Paramètres"),
    ("XboxGamingOverlay", "Xbox Game Bar"),
];

/// Path of a desktop program from its record key (`C:#Apps#zoom.exe`), None for store apps.
pub fn program_path(key: &str) -> Option<std::path::PathBuf> {
    key.contains('#').then(|| std::path::PathBuf::from(key.replace('#', "\\")))
}

/// Sorted, without duplicates, at most `MAX_USERS`.
pub fn users(labels: impl IntoIterator<Item = String>) -> Vec<String> {
    let mut list: Vec<String> = labels.into_iter().filter(|l| !l.is_empty()).collect();
    list.sort_by_key(|l| l.to_lowercase());
    list.dedup_by(|a, b| a.eq_ignore_ascii_case(b));
    list.truncate(MAX_USERS);
    list
}

#[cfg(windows)]
pub use native::current_users;

#[cfg(windows)]
mod native {
    use super::{app_label, in_use, program_path, users, Capability};
    use crate::modules::system::{metrics, mixer};
    use windows::core::{HSTRING, PCWSTR, PWSTR};
    use windows::Win32::Foundation::ERROR_SUCCESS;
    use windows::Win32::System::Registry::{
        RegCloseKey, RegEnumKeyExW, RegGetValueW, RegOpenKeyExW, HKEY, HKEY_CURRENT_USER, KEY_READ, RRF_RT_REG_QWORD,
    };

    const STORE: &str = r"Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore";
    const NON_PACKAGED: &str = "NonPackaged";
    /// Keys of desktop programs are their path: room for a long one.
    const NAME_CHARS: usize = 512;
    /// An app list far longer than any real one only bounds the work.
    const MAX_KEYS: u32 = 512;

    /// Closes the key when dropped.
    struct Key(HKEY);

    impl Key {
        fn open(parent: HKEY, path: &str) -> Option<Key> {
            let path = HSTRING::from(path);
            let mut key = HKEY::default();
            let status = unsafe { RegOpenKeyExW(parent, PCWSTR(path.as_ptr()), None, KEY_READ, &mut key) };
            (status == ERROR_SUCCESS).then_some(Key(key))
        }

        fn children(&self) -> Vec<String> {
            let mut names = Vec::new();
            let mut buffer = vec![0u16; NAME_CHARS];
            for index in 0..MAX_KEYS {
                let mut len = buffer.len() as u32;
                let status = unsafe { RegEnumKeyExW(self.0, index, Some(PWSTR(buffer.as_mut_ptr())), &mut len, None, None, None, None) };
                if status != ERROR_SUCCESS {
                    break; // ERROR_NO_MORE_ITEMS, or a key we cannot read
                }
                names.push(String::from_utf16_lossy(&buffer[..len as usize]));
            }
            names
        }

        fn qword(&self, child: &str, value: &str) -> u64 {
            let (child, value) = (HSTRING::from(child), HSTRING::from(value));
            let mut data = 0u64;
            let mut size = std::mem::size_of::<u64>() as u32;
            let status = unsafe {
                RegGetValueW(
                    self.0,
                    PCWSTR(child.as_ptr()),
                    PCWSTR(value.as_ptr()),
                    RRF_RT_REG_QWORD,
                    None,
                    Some((&mut data as *mut u64).cast()),
                    Some(&mut size),
                )
            };
            if status == ERROR_SUCCESS { data } else { 0 }
        }

        /// Labels of the apps among this key's children that use the device now.
        fn using(&self) -> impl Iterator<Item = String> + '_ {
            self.children()
                .into_iter()
                .filter(|name| name != NON_PACKAGED)
                .filter(|name| in_use(self.qword(name, "LastUsedTimeStart"), self.qword(name, "LastUsedTimeStop")))
                .map(|name| label(&name))
        }
    }

    /// A desktop program by its own name ("Microsoft Edge"), a store app by its package.
    fn label(key: &str) -> String {
        match program_path(key) {
            Some(path) => metrics::program_name(&path, mixer::file_description(&path).as_deref()),
            None => app_label(key),
        }
    }

    impl Drop for Key {
        fn drop(&mut self) {
            let _ = unsafe { RegCloseKey(self.0) };
        }
    }

    /// The apps using the device right now (store apps and desktop programs).
    pub fn current_users(capability: Capability) -> Vec<String> {
        let Some(root) = Key::open(HKEY_CURRENT_USER, &format!(r"{STORE}\{}", capability.key())) else {
            return Vec::new();
        };
        let mut labels: Vec<String> = root.using().collect();
        if let Some(desktop) = Key::open(root.0, NON_PACKAGED) {
            labels.extend(desktop.using());
        }
        users(labels)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_device_is_in_use_between_start_and_stop() {
        assert!(in_use(133_000, 0));
        assert!(!in_use(133_000, 133_100));
        assert!(!in_use(0, 0));
    }

    #[test]
    fn labels_come_from_the_key() {
        assert_eq!(app_label(r"C:#Program Files#Zoom#bin#Zoom.EXE"), "Zoom");
        assert_eq!(app_label("MSTeams_8wekyb3d8bbwe"), "Teams");
        assert_eq!(app_label("TelegramMessengerLLP.TelegramDesktop_t4vj0pshhgkwm"), "Telegram");
        assert_eq!(app_label("Microsoft.WindowsCamera_8wekyb3d8bbwe"), "Caméra");
        assert_eq!(program_path(r"C:#Apps#zoom.exe"), Some(std::path::PathBuf::from(r"C:\Apps\zoom.exe")));
        assert_eq!(program_path("MSTeams_8wekyb3d8bbwe"), None);
    }

    #[test]
    fn users_are_sorted_unique_and_capped() {
        let many = (0..10).map(|i| format!("App{i}"));
        assert_eq!(users(many).len(), MAX_USERS);
        assert_eq!(users(["zoom".to_owned(), "Teams".into(), "Zoom".into(), String::new()]), ["Teams", "zoom"]);
    }
}
