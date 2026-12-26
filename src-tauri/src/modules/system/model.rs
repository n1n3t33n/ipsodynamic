//! Pure system model: volume, brightness, battery and Wi-Fi as the island shows them,
//! the conversions from raw Windows values, and when to show the on-screen display (OSD).

use serde::{Deserialize, Serialize};

const MAX_SSID_BYTES: usize = 32;
/// `SYSTEM_POWER_STATUS` sentinels.
const BATTERY_FLAG_NONE: u8 = 128;
const BATTERY_FLAG_CHARGING: u8 = 8;
const PERCENT_UNKNOWN: u8 = 255;
const AC_ONLINE: u8 = 1;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Volume {
    pub percent: u8,
    pub muted: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Battery {
    pub percent: u8,
    pub charging: bool,
    pub plugged: bool,
    /// Full charge capacity against the design capacity, when Windows reports both.
    pub health: Option<u8>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Wifi {
    /// None when Windows hides the network name (location permission off).
    pub ssid: Option<String>,
    pub signal: u8,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemState {
    pub volume: Option<Volume>,
    pub brightness: Option<u8>,
    pub battery: Option<Battery>,
    pub wifi: Option<Wifi>,
    /// Processor, memory and network: measured only while the system tab is open.
    pub stats: Option<Stats>,
    /// Keyboard locks, for the "Verr. Maj" alert of the closed island.
    pub caps_lock: bool,
    pub num_lock: bool,
    /// Apps using the camera or the microphone right now (privacy dots).
    pub camera: Vec<String>,
    pub microphone: Vec<String>,
}

/// An audio output (speakers, headphones…).
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OutputDevice {
    pub id: String,
    pub name: String,
    pub default: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum NetworkKind {
    Wifi,
    Ethernet,
    Offline,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Network {
    pub kind: NetworkKind,
    pub down_bytes_per_sec: u64,
    pub up_bytes_per_sec: u64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Stats {
    /// None until two processor samples were taken.
    pub cpu_percent: Option<u8>,
    pub memory_used_mb: u32,
    pub memory_total_mb: u32,
    pub network: Option<Network>,
}

/// One app of the volume mixer: every audio session of the same program, grouped.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppAudio {
    /// The program path in lower case, or "system" for Windows sounds.
    pub id: String,
    pub name: String,
    pub percent: u8,
    pub muted: bool,
    /// Playing right now (an app can keep a silent session open).
    pub active: bool,
    /// `data:image/png` of the program's icon, when asked for and found.
    pub icon: Option<String>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum OsdKind {
    Volume,
    Brightness,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Osd {
    pub kind: OsdKind,
    pub percent: u8,
    pub muted: bool,
}

/// Commands the UI may send; the payload is validated by deserialization.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum SystemAction {
    SetVolume { percent: u8 },
    /// Relative change, e.g. the mouse wheel over the closed island (+5 / -5).
    StepVolume { delta: i8 },
    ToggleMute,
    SetBrightness { percent: u8 },
    /// `id` is an `AppAudio::id` of the mixer.
    SetAppVolume { id: String, percent: u8 },
    ToggleAppMute { id: String },
    /// `id` is an `OutputDevice::id`.
    SetOutput { id: String },
}

/// Volume after a relative step, kept within 0–100 %.
pub fn stepped_percent(current: u8, delta: i8) -> u8 {
    (i16::from(current.min(100)) + i16::from(delta)).clamp(0, 100) as u8
}

/// 0.0–1.0 scalar → 0–100 %, rounded; out-of-range or NaN input is clamped.
pub fn scalar_to_percent(level: f32) -> u8 {
    if level.is_nan() {
        return 0;
    }
    (level.clamp(0.0, 1.0) * 100.0).round() as u8
}

/// 0–100 % → 0.0–1.0 scalar (values above 100 are capped).
pub fn percent_to_scalar(percent: u8) -> f32 {
    f32::from(percent.min(100)) / 100.0
}

/// Battery from `SYSTEM_POWER_STATUS` fields; None on desktops or when unknown.
pub fn battery_from_raw(ac_line_status: u8, battery_flag: u8, life_percent: u8) -> Option<Battery> {
    if battery_flag == BATTERY_FLAG_NONE || life_percent == PERCENT_UNKNOWN || battery_flag == PERCENT_UNKNOWN {
        return None;
    }
    Some(Battery {
        percent: life_percent.min(100),
        charging: battery_flag & BATTERY_FLAG_CHARGING != 0,
        plugged: ac_line_status == AC_ONLINE,
        health: None,
    })
}

/// Network name from a `DOT11_SSID`; None if empty or malformed.
pub fn ssid_from_bytes(bytes: &[u8], length: u32) -> Option<String> {
    let length = usize::try_from(length).ok()?.min(MAX_SSID_BYTES).min(bytes.len());
    let name = String::from_utf8_lossy(&bytes[..length])
        .trim_matches(|c: char| c == '\0' || c.is_whitespace())
        .to_owned();
    (!name.is_empty()).then_some(name)
}

/// What changed between two readings deserves an OSD? Volume wins over brightness.
/// The very first reading (None → Some) never triggers one.
pub fn osd_for(previous: &SystemState, next: &SystemState) -> Option<Osd> {
    if let (Some(before), Some(after)) = (previous.volume, next.volume)
        && before != after
    {
        return Some(Osd { kind: OsdKind::Volume, percent: after.percent, muted: after.muted });
    }
    match (previous.brightness, next.brightness) {
        (Some(before), Some(after)) if before != after => {
            Some(Osd { kind: OsdKind::Brightness, percent: after, muted: false })
        }
        _ => None,
    }
}

#[cfg(test)]
#[path = "model_tests.rs"]
mod tests;
