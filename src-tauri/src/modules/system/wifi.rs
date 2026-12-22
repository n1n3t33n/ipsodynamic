//! Current Wi-Fi connection: network name (when Windows allows it) and signal quality.

use super::model::{self, Wifi};
use windows::Win32::Foundation::HANDLE;
use windows::Win32::NetworkManagement::WiFi::{
    wlan_interface_state_connected, wlan_intf_opcode_current_connection, WlanCloseHandle, WlanEnumInterfaces,
    WlanFreeMemory, WlanOpenHandle, WlanQueryInterface, WLAN_CONNECTION_ATTRIBUTES, WLAN_INTERFACE_INFO_LIST,
};

const WLAN_CLIENT_VERSION_2: u32 = 2;
const ERROR_SUCCESS: u32 = 0;
const MAX_SIGNAL: u32 = 100;

/// Owns a WLAN client handle and closes it on drop.
pub struct WifiClient(HANDLE);

impl Drop for WifiClient {
    fn drop(&mut self) {
        unsafe { WlanCloseHandle(self.0, None) };
    }
}

impl WifiClient {
    pub fn open() -> Option<Self> {
        let (mut negotiated, mut handle) = (0u32, HANDLE::default());
        let status = unsafe { WlanOpenHandle(WLAN_CLIENT_VERSION_2, None, &mut negotiated, &mut handle) };
        (status == ERROR_SUCCESS).then_some(Self(handle))
    }

    /// First connected interface, or None (no Wi-Fi, disconnected, or access refused).
    pub fn read(&self) -> Option<Wifi> {
        unsafe {
            let mut list: *mut WLAN_INTERFACE_INFO_LIST = std::ptr::null_mut();
            if WlanEnumInterfaces(self.0, None, &mut list) != ERROR_SUCCESS || list.is_null() {
                return None;
            }
            let count = (*list).dwNumberOfItems as usize;
            let interfaces = std::slice::from_raw_parts((*list).InterfaceInfo.as_ptr(), count);
            let result = interfaces
                .iter()
                .filter(|i| i.isState == wlan_interface_state_connected)
                .find_map(|i| self.connection(&i.InterfaceGuid));
            WlanFreeMemory(list as *const _);
            result
        }
    }

    unsafe fn connection(&self, interface: &windows::core::GUID) -> Option<Wifi> {
        let (mut size, mut data) = (0u32, std::ptr::null_mut());
        let status = unsafe {
            WlanQueryInterface(self.0, interface, wlan_intf_opcode_current_connection, None, &mut size, &mut data, None)
        };
        if status != ERROR_SUCCESS || data.is_null() || (size as usize) < std::mem::size_of::<WLAN_CONNECTION_ATTRIBUTES>() {
            if !data.is_null() {
                unsafe { WlanFreeMemory(data) };
            }
            return None;
        }
        let attributes = unsafe { &*(data as *const WLAN_CONNECTION_ATTRIBUTES) };
        let association = &attributes.wlanAssociationAttributes;
        let wifi = Wifi {
            ssid: model::ssid_from_bytes(&association.dot11Ssid.ucSSID, association.dot11Ssid.uSSIDLength),
            signal: association.wlanSignalQuality.min(MAX_SIGNAL) as u8,
        };
        unsafe { WlanFreeMemory(data) };
        Some(wifi)
    }
}
