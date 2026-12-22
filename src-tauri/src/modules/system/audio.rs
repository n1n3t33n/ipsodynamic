//! Default playback device volume (Core Audio). COM objects stay on the worker thread.

use super::model::{self, Volume};
use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
use windows::Win32::Media::Audio::{eConsole, eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_ALL};

pub struct Audio {
    endpoint: IAudioEndpointVolume,
}

fn err(e: windows::core::Error) -> String {
    e.message().to_string()
}

impl Audio {
    /// Opens the current default output (call again when the user switches devices).
    pub fn open() -> Result<Self, String> {
        unsafe {
            let devices: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).map_err(err)?;
            let device = devices.GetDefaultAudioEndpoint(eRender, eConsole).map_err(err)?;
            let endpoint = device.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None).map_err(err)?;
            Ok(Self { endpoint })
        }
    }

    pub fn read(&self) -> Option<Volume> {
        unsafe {
            let level = self.endpoint.GetMasterVolumeLevelScalar().ok()?;
            let muted = self.endpoint.GetMute().ok()?.as_bool();
            Some(Volume { percent: model::scalar_to_percent(level), muted })
        }
    }

    pub fn set_percent(&self, percent: u8) -> Result<(), String> {
        unsafe { self.endpoint.SetMasterVolumeLevelScalar(model::percent_to_scalar(percent), std::ptr::null()).map_err(err) }
    }

    pub fn toggle_mute(&self) -> Result<(), String> {
        unsafe {
            let muted = self.endpoint.GetMute().map_err(err)?.as_bool();
            self.endpoint.SetMute(!muted, std::ptr::null()).map_err(err)
        }
    }
}
