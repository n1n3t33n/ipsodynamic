//! Weather for the overview hub, only while its option is on.

use crate::core::preferences;
use crate::core::state::IslandState;
use crate::modules::weather::{Weather, WeatherService};
use std::sync::Arc;
use tauri::{AppHandle, Manager};

const SECTION: &str = "overview";
const KEY: &str = "showWeather";

fn enabled(app: &AppHandle) -> bool {
    let config = app.state::<IslandState>().config();
    let values = preferences::effective(&preferences::sections(app), &config);
    values.get(SECTION).and_then(|s| s.get(KEY)).and_then(serde_json::Value::as_bool).unwrap_or(false)
}

/// Current weather (cached for 30 min; `refresh` shortens that to one minute). No request is
/// made while the option is off.
#[tauri::command]
pub async fn get_weather(app: AppHandle, refresh: bool) -> Result<Weather, String> {
    if !enabled(&app) {
        return Err("the weather option is off".to_owned());
    }
    let service = Arc::clone(&app.state::<Arc<WeatherService>>());
    tauri::async_runtime::spawn_blocking(move || service.get(refresh)).await.map_err(|e| format!("weather task: {e}"))?
}
