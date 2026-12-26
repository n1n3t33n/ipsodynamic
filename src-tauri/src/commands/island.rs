use crate::core::config::AppConfig;
use crate::core::geometry::Rect;
use crate::core::state::IslandState;
use tauri::State;

/// Largest island the UI may report, in logical px. Guards against bogus values.
const MAX_ISLAND_SIDE_PX: f64 = 4096.0;

/// A horizontal swipe on the island (when set to dismiss): hidden until the menu shows it.
#[tauri::command]
pub fn hide_island(app: tauri::AppHandle) -> Result<(), String> {
    crate::core::menu_settings::hide_island(&app)
}

#[tauri::command]
pub fn get_config(state: State<'_, IslandState>) -> AppConfig {
    state.config()
}

/// The UI reports where the island is drawn so clicks there are not passed through.
#[tauri::command]
pub fn set_island_rect(rect: Rect, state: State<'_, IslandState>) -> Result<(), String> {
    validate_rect(&rect)?;
    state.set_island_rect(rect);
    Ok(())
}

fn validate_rect(rect: &Rect) -> Result<(), String> {
    if !rect.is_valid() {
        return Err("island rect must have a finite, positive size".into());
    }
    if rect.width > MAX_ISLAND_SIDE_PX || rect.height > MAX_ISLAND_SIDE_PX {
        return Err(format!("island rect larger than {MAX_ISLAND_SIDE_PX}px"));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_a_normal_rect() {
        assert!(validate_rect(&Rect::new(100.0, 0.0, 200.0, 36.0)).is_ok());
    }

    #[test]
    fn rejects_empty_or_huge_rects() {
        assert!(validate_rect(&Rect::new(0.0, 0.0, 0.0, 36.0)).is_err());
        assert!(validate_rect(&Rect::new(0.0, 0.0, 5000.0, 36.0)).is_err());
    }
}
