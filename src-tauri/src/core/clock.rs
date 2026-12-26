//! Time helpers shared by modules: wall clock and Windows time values.

use std::time::{SystemTime, UNIX_EPOCH};

const TICKS_PER_MS: i64 = 10_000;
/// 100-ns ticks between 1601-01-01 (Windows epoch) and 1970-01-01 (Unix epoch).
const UNIX_EPOCH_IN_FILETIME_TICKS: i64 = 116_444_736_000_000_000;

/// Milliseconds since the Unix epoch (0 if the system clock is before 1970).
pub fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

/// `TimeSpan` (100-ns ticks) → milliseconds; negative values become 0.
/// Milliseconds → 100-ns ticks, saturating instead of overflowing.
pub fn ms_to_ticks(ms: u64) -> i64 {
    i64::try_from(ms).unwrap_or(i64::MAX).saturating_mul(TICKS_PER_MS)
}

pub fn ticks_to_ms(ticks: i64) -> u64 {
    u64::try_from(ticks / TICKS_PER_MS).unwrap_or(0)
}

/// `DateTime` (100-ns ticks since 1601) → Unix milliseconds; earlier dates become 0.
pub fn filetime_to_unix_ms(ticks: i64) -> u64 {
    ticks_to_ms(ticks.saturating_sub(UNIX_EPOCH_IN_FILETIME_TICKS))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_windows_times() {
        assert_eq!(ticks_to_ms(1_234 * TICKS_PER_MS), 1_234);
        assert_eq!(ticks_to_ms(-5), 0);
        // 2024-01-01T00:00:00Z
        assert_eq!(filetime_to_unix_ms(133_485_408_000_000_000), 1_704_067_200_000);
        assert_eq!(filetime_to_unix_ms(0), 0);
    }
}
