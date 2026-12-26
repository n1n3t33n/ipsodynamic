//! Local weather for the overview hub. Not an island module: the overview asks for it only
//! while its "Météo" option is on. The position comes from the public IP address (geojs.io),
//! the forecast from open-meteo.com; neither needs an account or a key.

mod remote;

use serde::Serialize;
use std::sync::Mutex;
use std::time::{Duration, Instant};

/// The forecast changes slowly: one request per half hour at most.
const FRESH_FOR: Duration = Duration::from_secs(30 * 60);
/// A manual refresh still waits this long, so repeated clicks do not hammer the services.
const MIN_REFRESH: Duration = Duration::from_secs(60);
const MAX_CITY_CHARS: usize = 60;

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Sky {
    Clear,
    PartlyCloudy,
    Cloudy,
    Fog,
    Drizzle,
    Rain,
    Snow,
    Storm,
}

/// What the overview shows.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Weather {
    pub temperature_c: i32,
    pub sky: Sky,
    pub label: String,
    pub city: String,
    pub is_day: bool,
}

/// A point on Earth, checked before it is sent anywhere.
#[derive(Clone, Debug, PartialEq)]
pub struct Place {
    pub latitude: f64,
    pub longitude: f64,
    pub city: String,
}

impl Place {
    pub fn new(latitude: f64, longitude: f64, city: &str) -> Option<Self> {
        let valid = latitude.is_finite() && longitude.is_finite() && latitude.abs() <= 90.0 && longitude.abs() <= 180.0;
        valid.then(|| Self { latitude, longitude, city: city.trim().chars().take(MAX_CITY_CHARS).collect() })
    }
}

/// WMO weather interpretation codes, as open-meteo returns them.
pub fn sky(code: u16) -> Sky {
    match code {
        0 => Sky::Clear,
        1 | 2 => Sky::PartlyCloudy,
        45 | 48 => Sky::Fog,
        51..=57 => Sky::Drizzle,
        61..=67 | 80..=82 => Sky::Rain,
        71..=77 | 85 | 86 => Sky::Snow,
        95..=99 => Sky::Storm,
        _ => Sky::Cloudy,
    }
}

pub fn label(sky: Sky) -> &'static str {
    match sky {
        Sky::Clear => "Dégagé",
        Sky::PartlyCloudy => "Éclaircies",
        Sky::Cloudy => "Nuageux",
        Sky::Fog => "Brouillard",
        Sky::Drizzle => "Bruine",
        Sky::Rain => "Pluie",
        Sky::Snow => "Neige",
        Sky::Storm => "Orage",
    }
}

fn is_fresh(at: Instant, now: Instant, refresh: bool) -> bool {
    let age = now.saturating_duration_since(at);
    age < if refresh { MIN_REFRESH } else { FRESH_FOR }
}

/// Last answer and the place it was for. The place is looked up once per run.
#[derive(Default)]
pub struct WeatherService {
    place: Mutex<Option<Place>>,
    last: Mutex<Option<(Instant, Weather)>>,
}

impl WeatherService {
    /// Cached weather when fresh enough, otherwise a new request (blocking: call it off the UI thread).
    pub fn get(&self, refresh: bool) -> Result<Weather, String> {
        let cached = self.last.lock().map_err(|_| "weather cache poisoned")?.clone();
        if let Some((_, weather)) = cached.filter(|(at, _)| is_fresh(*at, Instant::now(), refresh)) {
            return Ok(weather);
        }
        let agent = remote::agent();
        let place = self.place(&agent)?;
        let weather = remote::forecast(&agent, &place)?;
        *self.last.lock().map_err(|_| "weather cache poisoned")? = Some((Instant::now(), weather.clone()));
        Ok(weather)
    }

    fn place(&self, agent: &ureq::Agent) -> Result<Place, String> {
        let mut slot = self.place.lock().map_err(|_| "weather place poisoned")?;
        if let Some(place) = slot.as_ref() {
            return Ok(place.clone());
        }
        let place = remote::locate(agent)?;
        *slot = Some(place.clone());
        Ok(place)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wmo_codes_map_to_a_sky() {
        assert_eq!(sky(0), Sky::Clear);
        assert_eq!(sky(2), Sky::PartlyCloudy);
        assert_eq!(sky(3), Sky::Cloudy);
        assert_eq!(sky(48), Sky::Fog);
        assert_eq!(sky(55), Sky::Drizzle);
        assert_eq!(sky(81), Sky::Rain);
        assert_eq!(sky(86), Sky::Snow);
        assert_eq!(sky(99), Sky::Storm);
        assert_eq!(label(Sky::PartlyCloudy), "Éclaircies");
    }

    #[test]
    fn places_outside_the_globe_are_refused() {
        assert!(Place::new(48.85, 2.35, " Paris ").is_some_and(|p| p.city == "Paris"));
        assert!(Place::new(91.0, 0.0, "").is_none());
        assert!(Place::new(0.0, f64::NAN, "").is_none());
        let long = "x".repeat(200);
        assert_eq!(Place::new(0.0, 0.0, &long).map(|p| p.city.len()), Some(MAX_CITY_CHARS));
    }

    #[test]
    fn manual_refresh_waits_a_minute() {
        let at = Instant::now();
        let later = at + Duration::from_secs(90);
        assert!(is_fresh(at, later, false));
        assert!(!is_fresh(at, later, true));
        assert!(!is_fresh(at, at + FRESH_FOR, false));
    }
}
