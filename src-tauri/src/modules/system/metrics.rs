//! Pure conversions of the raw Windows counters shown in the system tab: processor load from
//! two time samples, network rates from two byte counts, battery health, program names.

use std::path::Path;

/// `GetSystemTimes` values (100 ns units); kernel time includes idle time.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct CpuTimes {
    pub idle: u64,
    pub kernel: u64,
    pub user: u64,
}

/// Share of the time the processors were busy between two samples (None if no time passed).
pub fn cpu_percent(before: CpuTimes, after: CpuTimes) -> Option<u8> {
    let idle = after.idle.checked_sub(before.idle)?;
    let total = after.kernel.checked_sub(before.kernel)?.checked_add(after.user.checked_sub(before.user)?)?;
    if total == 0 {
        return None;
    }
    let busy = total.saturating_sub(idle);
    Some(((busy as f64 / total as f64) * 100.0).round().clamp(0.0, 100.0) as u8)
}

/// Bytes per second between two counter readings; a counter that went back (adapter reset)
/// gives 0 rather than a huge number.
pub fn bytes_per_second(before: u64, after: u64, elapsed_ms: u64) -> u64 {
    if elapsed_ms == 0 {
        return 0;
    }
    after.saturating_sub(before).saturating_mul(1000) / elapsed_ms
}

/// Full charge capacity as a share of the design capacity, capped at 100 %.
pub fn health_percent(full_charge: u32, design: u32) -> Option<u8> {
    if full_charge == 0 || design == 0 {
        return None;
    }
    Some(((f64::from(full_charge) / f64::from(design)) * 100.0).round().min(100.0) as u8)
}

/// `MEMORYSTATUSEX` bytes → megabytes.
pub fn megabytes(bytes: u64) -> u32 {
    u32::try_from(bytes / (1024 * 1024)).unwrap_or(u32::MAX)
}

/// A readable name for a program: its description when it has one ("Google Chrome"),
/// else its file name without extension, first letter in capitals ("Spotify").
pub fn program_name(path: &Path, description: Option<&str>) -> String {
    if let Some(text) = description.map(str::trim).filter(|d| !d.is_empty()) {
        return text.to_owned();
    }
    let stem = path.file_stem().and_then(|s| s.to_str()).unwrap_or("Application");
    let mut chars = stem.chars();
    match chars.next() {
        Some(first) => first.to_uppercase().chain(chars).collect(),
        None => "Application".to_owned(),
    }
}

/// The mixer groups sessions by program: its path, case-insensitive.
pub fn program_id(path: &Path) -> String {
    path.to_string_lossy().to_lowercase()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn processor_load_from_two_samples() {
        let before = CpuTimes { idle: 100, kernel: 200, user: 100 };
        let after = CpuTimes { idle: 175, kernel: 300, user: 200 };
        assert_eq!(cpu_percent(before, after), Some(63)); // 200 elapsed, 75 idle
        assert_eq!(cpu_percent(before, before), None);
        assert_eq!(cpu_percent(after, before), None, "counters never go back");
    }

    #[test]
    fn network_rates() {
        assert_eq!(bytes_per_second(1_000, 3_000, 500), 4_000);
        assert_eq!(bytes_per_second(3_000, 1_000, 500), 0);
        assert_eq!(bytes_per_second(0, 10, 0), 0);
    }

    #[test]
    fn battery_health() {
        assert_eq!(health_percent(45_000, 50_000), Some(90));
        assert_eq!(health_percent(52_000, 50_000), Some(100));
        assert_eq!(health_percent(0, 50_000), None);
    }

    #[test]
    fn program_names() {
        let chrome = Path::new(r"C:\Program Files\Google\Chrome\Application\chrome.exe");
        assert_eq!(program_name(chrome, Some(" Google Chrome ")), "Google Chrome");
        assert_eq!(program_name(chrome, Some("")), "Chrome");
        assert_eq!(program_name(Path::new("spotify.exe"), None), "Spotify");
        assert_eq!(program_id(Path::new(r"C:\Apps\Spotify.EXE")), r"c:\apps\spotify.exe");
        assert_eq!(megabytes(16 * 1024 * 1024 * 1024), 16_384);
    }
}
