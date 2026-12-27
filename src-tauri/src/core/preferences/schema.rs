//! Describes a setting (kind, bounds, default) so the settings window can draw it and the
//! backend can check every value before saving it. Adding a setting = adding a `Field`.

use serde::Serialize;
use serde_json::Value;

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct ChoiceOption {
    pub value: String,
    pub label: String,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum FieldKind {
    Toggle,
    Choice { options: Vec<ChoiceOption> },
    Range { min: f64, max: f64, step: f64, unit: String },
    /// `#rrggbb`.
    Color,
    /// Every option once, in the order the user chose.
    Order { options: Vec<ChoiceOption> },
    /// Free text of at most `max_chars` characters; code is edited on several lines.
    #[serde(rename_all = "camelCase")]
    Text { max_chars: usize, syntax: TextSyntax },
}

/// What a text setting holds, so the settings window picks the editor (and checks GLSL).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum TextSyntax {
    Plain,
    Glsl,
    Javascript,
}

/// Show a field only while another field of the same section has a given value.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Condition {
    pub key: String,
    pub equals: Value,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Field {
    pub key: String,
    pub label: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub help: Option<String>,
    /// Sub-heading the field is listed under inside its section.
    pub group: String,
    pub kind: FieldKind,
    pub default: Value,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub visible_when: Option<Condition>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Section {
    pub id: String,
    pub label: String,
    /// Name of a Lucide icon, drawn by the settings window.
    pub icon: String,
    pub fields: Vec<Field>,
}

/// Floating-point tolerance when snapping a range value to its step.
const STEP_EPSILON: f64 = 1e-9;
/// Range values are rounded to this many decimals to drop float noise (0.30000000000000004).
const DECIMALS: f64 = 1e6;

impl Field {
    /// Checks a value for this field; ranges are clamped and snapped to their step.
    pub fn validate(&self, value: &Value) -> Result<Value, String> {
        match &self.kind {
            FieldKind::Toggle => value.as_bool().map(Value::Bool).ok_or_else(|| self.error("a boolean")),
            FieldKind::Choice { options } => value
                .as_str()
                .filter(|v| options.iter().any(|o| o.value == *v))
                .map(|v| Value::String(v.to_owned()))
                .ok_or_else(|| self.error("one of the listed options")),
            FieldKind::Range { min, max, step, .. } => {
                let number = value.as_f64().filter(|n| n.is_finite()).ok_or_else(|| self.error("a number"))?;
                Ok(number_value(snap(number.clamp(*min, *max), *min, *step)))
            }
            FieldKind::Color => value
                .as_str()
                .filter(|v| is_hex_color(v))
                .map(|v| Value::String(v.to_ascii_lowercase()))
                .ok_or_else(|| self.error("a #rrggbb colour")),
            FieldKind::Order { options } => {
                let list = value.as_array().ok_or_else(|| self.error("a list of options"))?;
                Ok(Value::from(complete_order(list, options)))
            }
            FieldKind::Text { max_chars, .. } => {
                let text = value.as_str().ok_or_else(|| self.error("a text"))?;
                if text.chars().count() > *max_chars {
                    return Err(self.error(&format!("at most {max_chars} characters")));
                }
                Ok(Value::String(text.replace('\0', "")))
            }
        }
    }

    /// Stored value if valid, otherwise the default: a bad entry never breaks the UI.
    pub fn effective(&self, stored: Option<&Value>) -> Value {
        stored.and_then(|v| self.validate(v).ok()).unwrap_or_else(|| self.default.clone())
    }

    fn error(&self, expected: &str) -> String {
        format!("setting '{}' expects {expected}", self.key)
    }
}

fn snap(value: f64, min: f64, step: f64) -> f64 {
    if step <= 0.0 {
        return value;
    }
    let steps = ((value - min) / step + STEP_EPSILON).round();
    ((min + steps * step) * DECIMALS).round() / DECIMALS
}

/// Whole numbers stay integers so stored values compare equal to integer defaults.
fn number_value(n: f64) -> Value {
    const MAX_EXACT_INT: f64 = 9_007_199_254_740_992.0; // 2^53
    if n.fract() == 0.0 && n.abs() < MAX_EXACT_INT {
        Value::from(n as i64)
    } else {
        Value::from(n)
    }
}

/// Known options in the given order, each once; options left out are appended in their
/// catalogue order, so a new tab added in an update still shows up.
fn complete_order(list: &[Value], options: &[ChoiceOption]) -> Vec<String> {
    let mut order: Vec<String> = Vec::with_capacity(options.len());
    for value in list.iter().filter_map(Value::as_str) {
        if options.iter().any(|o| o.value == value) && !order.iter().any(|v| v == value) {
            order.push(value.to_owned());
        }
    }
    for option in options {
        if !order.contains(&option.value) {
            order.push(option.value.clone());
        }
    }
    order
}

fn is_hex_color(value: &str) -> bool {
    value.len() == 7 && value.starts_with('#') && value[1..].chars().all(|c| c.is_ascii_hexdigit())
}

/// Builders, so catalogues read as a list of settings rather than struct literals.
pub mod build {
    use super::*;

    fn option_list(options: &[(&str, &str)]) -> Vec<ChoiceOption> {
        options.iter().map(|(v, l)| ChoiceOption { value: (*v).into(), label: (*l).into() }).collect()
    }

    pub fn choice(options: &[(&str, &str)]) -> FieldKind {
        FieldKind::Choice { options: option_list(options) }
    }

    pub fn order(options: &[(&str, &str)]) -> FieldKind {
        FieldKind::Order { options: option_list(options) }
    }

    pub fn text(max_chars: usize, syntax: super::TextSyntax) -> FieldKind {
        FieldKind::Text { max_chars, syntax }
    }

    pub fn range(min: f64, max: f64, step: f64, unit: &str) -> FieldKind {
        FieldKind::Range { min, max, step, unit: unit.into() }
    }

    pub fn field(group: &str, key: &str, label: &str, kind: FieldKind, default: Value) -> Field {
        Field { key: key.into(), label: label.into(), help: None, group: group.into(), kind, default, visible_when: None }
    }

    impl Field {
        pub fn help(self, text: &str) -> Self {
            Self { help: Some(text.into()), ..self }
        }

        pub fn when(self, key: &str, equals: Value) -> Self {
            Self { visible_when: Some(Condition { key: key.into(), equals }), ..self }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::build::*;
    use serde_json::json;

    #[test]
    fn orders_keep_known_options_once_and_append_the_missing_ones() {
        let f = field("g", "order", "Ordre", order(&[("a", "A"), ("b", "B"), ("c", "C")]), json!(["a", "b", "c"]));
        assert_eq!(f.validate(&json!(["c", "a", "c", "zzz"])), Ok(json!(["c", "a", "b"])));
        assert!(f.validate(&json!("a")).is_err());
    }

    #[test]
    fn texts_are_bounded_and_lose_nul_characters() {
        let f = field("g", "code", "Code", text(5, super::TextSyntax::Glsl), json!(""));
        assert_eq!(f.validate(&json!("a\u{0}b")), Ok(json!("ab")));
        assert_eq!(f.validate(&json!("ééééé")), Ok(json!("ééééé")));
        assert!(f.validate(&json!("toolong")).is_err());
        assert!(f.validate(&json!(3)).is_err());
    }

    #[test]
    fn toggles_accept_only_booleans() {
        let f = field("g", "shadow", "Ombre", super::FieldKind::Toggle, json!(true));
        assert_eq!(f.validate(&json!(false)), Ok(json!(false)));
        assert!(f.validate(&json!("yes")).is_err());
    }

    #[test]
    fn choices_accept_only_listed_values() {
        let f = field("g", "material", "Matière", choice(&[("graphite", "Graphite"), ("glass", "Verre")]), json!("graphite"));
        assert_eq!(f.validate(&json!("glass")), Ok(json!("glass")));
        assert!(f.validate(&json!("neon")).is_err());
        assert!(f.validate(&json!(3)).is_err());
    }

    #[test]
    fn ranges_clamp_and_snap() {
        let f = field("g", "bounce", "Rebond", range(0.0, 0.4, 0.02, ""), json!(0.18));
        assert_eq!(f.validate(&json!(0.31)), Ok(json!(0.32)));
        assert_eq!(f.validate(&json!(9)), Ok(json!(0.4)));
        assert_eq!(f.validate(&json!(-1)), Ok(json!(0)));
        assert!(f.validate(&json!("0.2")).is_err());
        let px = field("g", "width", "Largeur", range(140.0, 260.0, 4.0, "px"), json!(196));
        assert_eq!(px.validate(&json!(199)), Ok(json!(200)));
    }

    #[test]
    fn colours_must_be_hex() {
        let f = field("g", "accent", "Accent", super::FieldKind::Color, json!("#4ba3ff"));
        assert_eq!(f.validate(&json!("#AABBCC")), Ok(json!("#aabbcc")));
        assert!(f.validate(&json!("red")).is_err());
        assert!(f.validate(&json!("#abc")).is_err());
        assert!(f.validate(&json!("url(x)")).is_err());
    }

    #[test]
    fn invalid_stored_values_fall_back_to_the_default() {
        let f = field("g", "material", "Matière", choice(&[("graphite", "Graphite")]), json!("graphite"));
        assert_eq!(f.effective(Some(&json!("neon"))), json!("graphite"));
        assert_eq!(f.effective(None), json!("graphite"));
    }
}
