//! Shared secret that hook requests must carry. Stored in the app config directory.

use std::fs;
use std::path::Path;

pub const TOKEN_FILE: &str = "hook-token";
const TOKEN_BYTES: usize = 32;

/// 32 random bytes from the OS, hex-encoded (64 chars).
pub fn generate() -> Result<String, String> {
    let mut bytes = [0u8; TOKEN_BYTES];
    getrandom::fill(&mut bytes).map_err(|e| format!("no system randomness: {e}"))?;
    Ok(bytes.iter().map(|b| format!("{b:02x}")).collect())
}

fn is_well_formed(token: &str) -> bool {
    token.len() == TOKEN_BYTES * 2 && token.bytes().all(|b| b.is_ascii_hexdigit())
}

/// Reuses the stored token, or creates and stores a new one.
pub fn load_or_create(dir: &Path) -> Result<String, String> {
    let path = dir.join(TOKEN_FILE);
    if let Ok(stored) = fs::read_to_string(&path) {
        let stored = stored.trim();
        if is_well_formed(stored) {
            return Ok(stored.to_owned());
        }
    }
    let token = generate()?;
    fs::create_dir_all(dir).map_err(|e| format!("cannot create {}: {e}", dir.display()))?;
    fs::write(&path, &token).map_err(|e| format!("cannot write {}: {e}", path.display()))?;
    Ok(token)
}

/// Compares in constant time for equal lengths, so timing does not leak the token.
pub fn matches(expected: &str, provided: &str) -> bool {
    expected.len() == provided.len()
        && expected.bytes().zip(provided.bytes()).fold(0u8, |acc, (a, b)| acc | (a ^ b)) == 0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn generated_tokens_are_hex_and_unique() {
        let a = generate().unwrap();
        let b = generate().unwrap();
        assert!(is_well_formed(&a));
        assert_ne!(a, b);
    }

    #[test]
    fn load_or_create_persists_the_token() {
        let dir = std::env::temp_dir().join(format!("ipsodynamic-token-{}", std::process::id()));
        let first = load_or_create(&dir).unwrap();
        assert_eq!(load_or_create(&dir).unwrap(), first);
        fs::write(dir.join(TOKEN_FILE), "tampered").unwrap();
        assert_ne!(load_or_create(&dir).unwrap(), "tampered");
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn matches_requires_exact_equality() {
        assert!(matches("abc", "abc"));
        assert!(!matches("abc", "abd"));
        assert!(!matches("abc", "ab"));
        assert!(!matches("abc", ""));
    }
}
