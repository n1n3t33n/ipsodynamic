//! Built-in screen brightness through WMI (laptops). External monitors are not covered.

use serde::Deserialize;
use wmi::WMIConnection;

#[derive(Deserialize)]
#[serde(rename = "WmiMonitorBrightness", rename_all = "PascalCase")]
struct MonitorBrightness {
    current_brightness: u8,
    active: bool,
}

pub struct Brightness {
    connection: WMIConnection,
}

impl Brightness {
    /// Must be created on the thread that will use it (WMI connections are not `Send`).
    pub fn open() -> Result<Self, String> {
        let connection = WMIConnection::with_namespace_path("ROOT\\WMI").map_err(|e| e.to_string())?;
        Ok(Self { connection })
    }

    pub fn read(&self) -> Option<u8> {
        let monitors: Vec<MonitorBrightness> = self.connection.query().ok()?;
        monitors.into_iter().find(|m| m.active).map(|m| m.current_brightness.min(100))
    }
}
