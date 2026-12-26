//! Processor load, memory in use and network traffic, sampled by the system worker while the
//! system tab is open. Each sampler keeps its previous reading to compute a rate.

use super::metrics::{self, CpuTimes};
use super::model::{Network, NetworkKind, Stats};
use std::time::Instant;
use windows::Win32::Foundation::{FILETIME, NO_ERROR};
use windows::Win32::NetworkManagement::IpHelper::{FreeMibTable, GetIfTable2, MIB_IF_TABLE2};
use windows::Win32::NetworkManagement::Ndis::IfOperStatusUp;
use windows::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};
use windows::Win32::System::Threading::GetSystemTimes;

/// `IF_TYPE_ETHERNET_CSMACD` and `IF_TYPE_IEEE80211` (ipifcons.h).
const IF_TYPE_ETHERNET: u32 = 6;
const IF_TYPE_WIFI: u32 = 71;
/// `InterfaceAndOperStatusFlags` bits: a physical adapter, not a filter stacked on one.
const FLAG_HARDWARE: u8 = 1;
const FLAG_FILTER: u8 = 2;

fn ticks(time: FILETIME) -> u64 {
    (u64::from(time.dwHighDateTime) << 32) | u64::from(time.dwLowDateTime)
}

fn cpu_times() -> Option<CpuTimes> {
    let (mut idle, mut kernel, mut user) = (FILETIME::default(), FILETIME::default(), FILETIME::default());
    unsafe { GetSystemTimes(Some(&mut idle), Some(&mut kernel), Some(&mut user)) }.ok()?;
    Some(CpuTimes { idle: ticks(idle), kernel: ticks(kernel), user: ticks(user) })
}

fn memory() -> Option<(u32, u32)> {
    let mut status = MEMORYSTATUSEX { dwLength: size_of::<MEMORYSTATUSEX>() as u32, ..Default::default() };
    unsafe { GlobalMemoryStatusEx(&mut status) }.ok()?;
    let total = metrics::megabytes(status.ullTotalPhys);
    Some((total.saturating_sub(metrics::megabytes(status.ullAvailPhys)), total))
}

struct Traffic {
    kind: NetworkKind,
    received: u64,
    sent: u64,
}

/// Bytes moved by the physical adapters that are up; Wi-Fi wins over Ethernet for the kind.
fn traffic() -> Option<Traffic> {
    let mut table: *mut MIB_IF_TABLE2 = std::ptr::null_mut();
    if unsafe { GetIfTable2(&mut table) } != NO_ERROR || table.is_null() {
        return None;
    }
    let mut total = Traffic { kind: NetworkKind::Offline, received: 0, sent: 0 };
    unsafe {
        let rows = std::slice::from_raw_parts((*table).Table.as_ptr(), (*table).NumEntries as usize);
        for row in rows {
            let flags = row.InterfaceAndOperStatusFlags._bitfield;
            let physical = flags & FLAG_HARDWARE != 0 && flags & FLAG_FILTER == 0;
            if !physical || row.OperStatus != IfOperStatusUp || !matches!(row.Type, IF_TYPE_ETHERNET | IF_TYPE_WIFI) {
                continue;
            }
            total.received = total.received.saturating_add(row.InOctets);
            total.sent = total.sent.saturating_add(row.OutOctets);
            total.kind = match (total.kind, row.Type) {
                (_, IF_TYPE_WIFI) => NetworkKind::Wifi,
                (NetworkKind::Offline, _) => NetworkKind::Ethernet,
                (kind, _) => kind,
            };
        }
        FreeMibTable(table as *const _);
    }
    Some(total)
}

/// Keeps the previous processor and network readings between two samples.
#[derive(Default)]
pub struct StatsSampler {
    cpu: Option<CpuTimes>,
    network: Option<(Instant, u64, u64)>,
}

impl StatsSampler {
    /// Forgets the previous readings (after a pause, a rate would cover the whole pause).
    pub fn reset(&mut self) {
        *self = Self::default();
    }

    pub fn sample(&mut self) -> Option<Stats> {
        let (memory_used_mb, memory_total_mb) = memory()?;
        let now = cpu_times();
        let cpu_percent = self.cpu.zip(now).and_then(|(before, after)| metrics::cpu_percent(before, after));
        self.cpu = now.or(self.cpu);
        Some(Stats { cpu_percent, memory_used_mb, memory_total_mb, network: self.network() })
    }

    fn network(&mut self) -> Option<Network> {
        let traffic = traffic()?;
        let now = Instant::now();
        let rates = self.network.map(|(at, received, sent)| {
            let elapsed = u64::try_from(now.duration_since(at).as_millis()).unwrap_or(u64::MAX);
            (metrics::bytes_per_second(received, traffic.received, elapsed), metrics::bytes_per_second(sent, traffic.sent, elapsed))
        });
        self.network = Some((now, traffic.received, traffic.sent));
        let (down, up) = rates.unwrap_or_default();
        Some(Network { kind: traffic.kind, down_bytes_per_sec: down, up_bytes_per_sec: up })
    }
}
