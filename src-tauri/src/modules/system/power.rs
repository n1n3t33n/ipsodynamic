//! Battery level and charging state.

use super::model::{self, Battery};
use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};

pub fn read() -> Option<Battery> {
    let mut status = SYSTEM_POWER_STATUS::default();
    unsafe { GetSystemPowerStatus(&mut status) }.ok()?;
    model::battery_from_raw(status.ACLineStatus, status.BatteryFlag, status.BatteryLifePercent)
}
