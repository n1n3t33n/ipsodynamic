//! Built-in screen brightness through WMI (laptops), read and set. External monitors are not
//! covered. The same `ROOT\WMI` connection also gives the battery capacities (`battery_health`).

use super::metrics;
use serde::{Deserialize, Serialize};
use wmi::WMIConnection;

/// Brightness changes apply at once (0 = no fade from Windows).
const SET_TIMEOUT_SECONDS: u32 = 0;

#[derive(Deserialize)]
#[serde(rename = "WmiMonitorBrightness", rename_all = "PascalCase")]
struct MonitorBrightness {
    current_brightness: u8,
    active: bool,
}

#[derive(Deserialize)]
#[allow(non_snake_case)]
#[serde(rename = "WmiMonitorBrightnessMethods")]
struct BrightnessMethods {
    __Path: String,
    #[serde(rename = "Active")]
    active: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "PascalCase")]
struct SetBrightness {
    timeout: u32,
    brightness: u8,
}

#[derive(Deserialize)]
#[serde(rename = "BatteryFullChargedCapacity", rename_all = "PascalCase")]
struct FullCharge {
    full_charged_capacity: u32,
}

#[derive(Deserialize)]
#[serde(rename = "BatteryStaticData", rename_all = "PascalCase")]
struct StaticData {
    designed_capacity: u32,
}

pub struct RootWmi {
    connection: WMIConnection,
}

impl RootWmi {
    /// Must be created on the thread that will use it (WMI connections are not `Send`).
    pub fn open() -> Result<Self, String> {
        let connection = WMIConnection::with_namespace_path("ROOT\\WMI").map_err(|e| e.to_string())?;
        Ok(Self { connection })
    }

    pub fn brightness(&self) -> Option<u8> {
        let monitors: Vec<MonitorBrightness> = self.connection.query().ok()?;
        monitors.into_iter().find(|m| m.active).map(|m| m.current_brightness.min(100))
    }

    pub fn set_brightness(&self, percent: u8) -> Result<(), String> {
        let monitors: Vec<BrightnessMethods> = self.connection.query().map_err(|e| e.to_string())?;
        let monitor = monitors.into_iter().find(|m| m.active).ok_or("no built-in screen")?;
        let input = SetBrightness { timeout: SET_TIMEOUT_SECONDS, brightness: percent.min(100) };
        self.connection
            .exec_instance_method::<BrightnessMethods, ()>(&monitor.__Path, "WmiSetBrightness", input)
            .map_err(|e| e.to_string())
    }

    /// Full charge capacity against the design capacity (None when the driver hides them).
    pub fn battery_health(&self) -> Option<u8> {
        let full: Vec<FullCharge> = self.connection.query().ok()?;
        let design: Vec<StaticData> = self.connection.query().ok()?;
        metrics::health_percent(full.first()?.full_charged_capacity, design.first()?.designed_capacity)
    }
}
