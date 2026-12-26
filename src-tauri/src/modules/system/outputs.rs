//! Audio outputs (speakers, headphones…): the list, and switching the default one in a click.
//!
//! Listing uses the public Core Audio API. Windows has no public API to change the default
//! output, so switching goes through `IPolicyConfig`, the interface the Windows sound settings
//! use themselves (also used by EarTrumpet and SoundSwitch). It is declared here; every method
//! keeps its place in the table even though only `SetDefaultEndpoint` is called.

use super::model::OutputDevice;
use std::ffi::c_void;
use windows::core::{GUID, HSTRING, PCWSTR};
use windows::Win32::Devices::FunctionDiscovery::PKEY_Device_FriendlyName;
use windows::Win32::Media::Audio::{
    eCommunications, eConsole, eMultimedia, eRender, IMMDeviceEnumerator, MMDeviceEnumerator, DEVICE_STATE_ACTIVE,
};
use windows::Win32::System::Com::StructuredStorage::{PropVariantClear, PropVariantToBSTR};
use windows::Win32::System::Com::{CoCreateInstance, CoTaskMemFree, CLSCTX_ALL, STGM_READ};

/// Outputs beyond this are ignored (a PC rarely has more than a handful).
const MAX_OUTPUTS: u32 = 16;
const CLSID_POLICY_CONFIG: GUID = GUID::from_u128(0x870af99c_171d_4f9e_af0d_e63df40c2bc9);

/// The interface itself, in its own module: its method names follow Windows, not Rust.
#[allow(non_snake_case)]
mod policy {
    use std::ffi::c_void;
    use windows::core::{HRESULT, PCWSTR};
    use windows::Win32::Foundation::PROPERTYKEY;
    use windows::Win32::Media::Audio::ERole;
    use windows_core::{IUnknown, IUnknown_Vtbl};

    #[windows_core::interface("f8679f50-850a-41cf-9c72-430f290290c8")]
    pub unsafe trait IPolicyConfig: IUnknown {
        fn GetMixFormat(&self, device: PCWSTR, format: *mut *mut c_void) -> HRESULT;
        fn GetDeviceFormat(&self, device: PCWSTR, default: i32, format: *mut *mut c_void) -> HRESULT;
        fn ResetDeviceFormat(&self, device: PCWSTR) -> HRESULT;
        fn SetDeviceFormat(&self, device: PCWSTR, endpoint: *mut c_void, mix: *mut c_void) -> HRESULT;
        fn GetProcessingPeriod(&self, device: PCWSTR, default: i32, period: *mut i64, minimum: *mut i64) -> HRESULT;
        fn SetProcessingPeriod(&self, device: PCWSTR, period: *mut i64) -> HRESULT;
        fn GetShareMode(&self, device: PCWSTR, mode: *mut c_void) -> HRESULT;
        fn SetShareMode(&self, device: PCWSTR, mode: *mut c_void) -> HRESULT;
        fn GetPropertyValue(&self, device: PCWSTR, key: *const PROPERTYKEY, value: *mut c_void) -> HRESULT;
        fn SetPropertyValue(&self, device: PCWSTR, key: *const PROPERTYKEY, value: *mut c_void) -> HRESULT;
        fn SetDefaultEndpoint(&self, device: PCWSTR, role: ERole) -> HRESULT;
        fn SetEndpointVisibility(&self, device: PCWSTR, visible: i32) -> HRESULT;
    }

    /// The one method used (the macro keeps the methods private to this module).
    pub fn set_default_endpoint(policy: &IPolicyConfig, device: PCWSTR, role: ERole) -> windows::core::Result<()> {
        unsafe { policy.SetDefaultEndpoint(device, role) }.ok()
    }
}
use policy::IPolicyConfig;

fn err(e: windows::core::Error) -> String {
    e.message().to_string()
}

fn enumerator() -> Result<IMMDeviceEnumerator, String> {
    unsafe { CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).map_err(err) }
}

/// The active outputs, the default one marked.
pub fn list() -> Result<Vec<OutputDevice>, String> {
    unsafe {
        let devices = enumerator()?;
        let default_id = devices.GetDefaultAudioEndpoint(eRender, eConsole).ok().and_then(|d| owned_id(d.GetId().ok()?));
        let collection = devices.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE).map_err(err)?;
        let count = collection.GetCount().map_err(err)?.min(MAX_OUTPUTS);
        let mut outputs = Vec::new();
        for index in 0..count {
            let Ok(device) = collection.Item(index) else { continue };
            let Some(id) = device.GetId().ok().and_then(|raw| owned_id(raw)) else { continue };
            let name = device
                .OpenPropertyStore(STGM_READ)
                .ok()
                .and_then(|store| {
                    let mut value = store.GetValue(&PKEY_Device_FriendlyName).ok()?;
                    let text = PropVariantToBSTR(&value).ok().map(|b| b.to_string());
                    let _ = PropVariantClear(&mut value);
                    text
                })
                .unwrap_or_else(|| "Sortie audio".to_owned());
            outputs.push(OutputDevice { default: default_id.as_deref() == Some(id.as_str()), id, name });
        }
        Ok(outputs)
    }
}

/// Copies a device id that Windows allocated, then frees it.
unsafe fn owned_id(raw: windows::core::PWSTR) -> Option<String> {
    let text = unsafe { raw.to_string().ok() };
    unsafe { CoTaskMemFree(Some(raw.0 as *const c_void)) };
    text
}

/// Makes `id` the default output for every role (apps, multimedia, calls), like a click in
/// the Windows sound settings. The id must be one `list` returned.
pub fn set_default(id: &str) -> Result<(), String> {
    if !list()?.iter().any(|o| o.id == id) {
        return Err("unknown audio output".to_owned());
    }
    let device = HSTRING::from(id);
    unsafe {
        let policy: IPolicyConfig = CoCreateInstance(&CLSID_POLICY_CONFIG, None, CLSCTX_ALL).map_err(err)?;
        for role in [eConsole, eMultimedia, eCommunications] {
            policy::set_default_endpoint(&policy, PCWSTR(device.as_ptr()), role).map_err(err)?;
        }
    }
    Ok(())
}
