//! The two HTTP calls. Answers are external data: every field is checked before use.

use super::{label, sky, Place, Weather};
use serde_json::Value;
use std::time::Duration;
use ureq::Agent;

const LOCATE_URL: &str = "https://get.geojs.io/v1/ip/geo.json";
const FORECAST_URL: &str = "https://api.open-meteo.com/v1/forecast";
const TIMEOUT: Duration = Duration::from_secs(6);
const USER_AGENT: &str = concat!("ipsodynamic/", env!("CARGO_PKG_VERSION"));

pub fn agent() -> Agent {
    Agent::config_builder().timeout_global(Some(TIMEOUT)).user_agent(USER_AGENT).build().into()
}

fn get_json(request: ureq::RequestBuilder<ureq::typestate::WithoutBody>) -> Result<Value, String> {
    let mut response = request.call().map_err(|e| format!("weather: {e}"))?;
    response.body_mut().read_json::<Value>().map_err(|e| format!("weather answer: {e}"))
}

/// The city of the public IP address.
pub fn locate(agent: &Agent) -> Result<Place, String> {
    place_from(&get_json(agent.get(LOCATE_URL))?).ok_or_else(|| "weather: no position for this connection".to_owned())
}

pub fn forecast(agent: &Agent, place: &Place) -> Result<Weather, String> {
    let request = agent
        .get(FORECAST_URL)
        .query("latitude", format!("{:.3}", place.latitude))
        .query("longitude", format!("{:.3}", place.longitude))
        .query("current", "temperature_2m,weather_code,is_day");
    weather_from(&get_json(request)?, &place.city).ok_or_else(|| "weather: unreadable forecast".to_owned())
}

/// geojs gives the coordinates as strings; numbers are accepted too.
fn number(value: Option<&Value>) -> Option<f64> {
    match value? {
        Value::Number(n) => n.as_f64(),
        Value::String(s) => s.trim().parse().ok(),
        _ => None,
    }
}

fn place_from(json: &Value) -> Option<Place> {
    let city = json.get("city").and_then(Value::as_str).unwrap_or_default();
    Place::new(number(json.get("latitude"))?, number(json.get("longitude"))?, city)
}

fn weather_from(json: &Value, city: &str) -> Option<Weather> {
    let current = json.get("current")?;
    let temperature = number(current.get("temperature_2m")).filter(|t| (-100.0..=70.0).contains(t))?;
    let code = current.get("weather_code").and_then(Value::as_u64).and_then(|c| u16::try_from(c).ok())?;
    let is_day = current.get("is_day").and_then(Value::as_u64).is_none_or(|d| d == 1);
    let sky = sky(code);
    Some(Weather { temperature_c: temperature.round() as i32, sky, label: label(sky).to_owned(), city: city.to_owned(), is_day })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::modules::weather::Sky;
    use serde_json::json;

    #[test]
    fn reads_a_geojs_answer() {
        let place = place_from(&json!({ "latitude": "48.8582", "longitude": "2.3387", "city": "Paris" })).unwrap();
        assert_eq!(place.city, "Paris");
        assert!((place.latitude - 48.8582).abs() < 1e-9);
        assert!(place_from(&json!({ "latitude": "nope", "longitude": "2" })).is_none());
        assert!(place_from(&json!({ "latitude": 10.0, "longitude": 20.0 })).is_some_and(|p| p.city.is_empty()));
    }

    #[test]
    fn reads_an_open_meteo_answer() {
        let answer = json!({ "current": { "temperature_2m": 12.6, "weather_code": 61, "is_day": 0 } });
        let weather = weather_from(&answer, "Lyon").unwrap();
        assert_eq!((weather.temperature_c, weather.sky, weather.is_day), (13, Sky::Rain, false));
        assert_eq!(weather.label, "Pluie");
        assert!(weather_from(&json!({ "current": { "temperature_2m": 900, "weather_code": 0 } }), "").is_none());
        assert!(weather_from(&json!({}), "").is_none());
    }

    /// Real request to open-meteo for a fixed point (no IP lookup). `cargo test -- --ignored`.
    #[test]
    #[ignore]
    fn live_forecast() {
        let place = Place::new(48.85, 2.35, "Paris").unwrap();
        let weather = forecast(&agent(), &place).unwrap();
        println!("{weather:?}");
    }
}
