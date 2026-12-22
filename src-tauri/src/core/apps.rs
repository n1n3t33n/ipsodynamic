//! Readable application names from Windows app identifiers.

/// Readable name from an AppUserModelID such as
/// `SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify`, `Spotify.exe` or `MSEdge`.
pub fn app_label(app_id: &str) -> String {
    let name = app_id.rsplit('!').next().unwrap_or(app_id);
    let name = match name.len().checked_sub(4) {
        Some(cut) if name.is_char_boundary(cut) && name[cut..].eq_ignore_ascii_case(".exe") => &name[..cut],
        _ => name,
    };
    name.to_owned()
}

#[cfg(test)]
mod tests {
    use super::app_label;

    #[test]
    fn labels_apps_from_their_ids() {
        assert_eq!(app_label("SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify"), "Spotify");
        assert_eq!(app_label("Spotify.exe"), "Spotify");
        assert_eq!(app_label("vlc.EXE"), "vlc");
        assert_eq!(app_label("MSEdge"), "MSEdge");
        assert_eq!(app_label(".exe"), "");
    }
}
