//! The assistants list as the user writes it ("Name | https://address", one per line), and
//! where a drawer goes beside the island. Pure functions, tested without a window.

use crate::core::geometry::DockEdge;
use serde::Serialize;
use tauri::Url;

/// At most this many assistants: the tab shows them all without scrolling.
pub const MAX_ASSISTANTS: usize = 12;
const MAX_NAME_CHARS: usize = 24;

/// One assistant of the list; `label` names its drawer window.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Assistant {
    pub name: String,
    pub url: String,
    pub label: String,
}

/// A drawer only opens https pages with a host and no password in the address.
fn safe_url(text: &str) -> Option<Url> {
    let url = Url::parse(text.trim()).ok()?;
    let host = url.host_str()?;
    let clean = url.scheme() == "https" && !host.is_empty() && url.username().is_empty() && url.password().is_none();
    clean.then_some(url)
}

/// Window label of a drawer: one per site, made of the characters a label allows.
fn label_of(url: &Url) -> String {
    let host: String = url.host_str().unwrap_or_default().chars().map(|c| if c.is_ascii_alphanumeric() { c } else { '-' }).collect();
    format!("assistant-{host}")
}

/// Reads "Name | https://…" lines; a line that does not fit is skipped, a site listed twice
/// keeps its first line, and the list stops at `MAX_ASSISTANTS`.
pub fn parse_list(text: &str) -> Vec<Assistant> {
    let mut list: Vec<Assistant> = Vec::new();
    for line in text.lines() {
        let Some((name, address)) = line.split_once('|') else { continue };
        let name: String = name.trim().chars().filter(|c| !c.is_control()).take(MAX_NAME_CHARS).collect();
        let Some(url) = safe_url(address) else { continue };
        let label = label_of(&url);
        if name.is_empty() || list.iter().any(|a| a.label == label) {
            continue;
        }
        list.push(Assistant { name, url: url.to_string(), label });
        if list.len() == MAX_ASSISTANTS {
            break;
        }
    }
    list
}

/// A rectangle in physical px: x, y, width, height.
pub type Bounds = (i32, i32, i32, i32);

/// Top-left corner of a drawer of `size` beside the island window: away from the screen edge,
/// `inset` px past the closed pill, centered on the island across the edge.
pub fn drawer_position(island: Bounds, size: (i32, i32), edge: DockEdge, inset: i32) -> (i32, i32) {
    let (x, y, width, height) = island;
    let center_x = x + (width - size.0) / 2;
    let center_y = y + (height - size.1) / 2;
    match edge {
        DockEdge::Top => (center_x, y + inset),
        DockEdge::Bottom => (center_x, y + height - size.1 - inset),
        DockEdge::Left => (x + inset, center_y),
        DockEdge::Right => (x + width - size.0 - inset, center_y),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_names_and_https_addresses() {
        let list = parse_list("Claude | https://claude.ai\n  Chat GPT|https://chatgpt.com/  \n");
        assert_eq!(list.len(), 2);
        assert_eq!(list[0], Assistant { name: "Claude".into(), url: "https://claude.ai/".into(), label: "assistant-claude-ai".into() });
        assert_eq!(list[1].name, "Chat GPT");
    }

    #[test]
    fn skips_unsafe_or_malformed_lines() {
        let text = "no separator\n | https://empty-name.example\nPlain | http://plain.example\nScript | javascript:alert(1)\nFile | file:///C:/x\nCreds | https://user:pw@site.example\nOk | https://ok.example";
        let names: Vec<_> = parse_list(text).into_iter().map(|a| a.name).collect();
        assert_eq!(names, vec!["Ok"]);
    }

    #[test]
    fn keeps_one_line_per_site_and_caps_the_list() {
        assert_eq!(parse_list("A | https://a.example\nB | https://a.example/other").len(), 1);
        let many: String = (0..20).map(|i| format!("S{i} | https://s{i}.example\n")).collect();
        assert_eq!(parse_list(&many).len(), MAX_ASSISTANTS);
        assert_eq!(parse_list(&format!("{} | https://x.example", "n".repeat(60)))[0].name.chars().count(), MAX_NAME_CHARS);
    }

    #[test]
    fn drawers_open_away_from_the_screen_edge() {
        let island = (700, 0, 520, 700);
        assert_eq!(drawer_position(island, (440, 600), DockEdge::Top, 60), (740, 60));
        assert_eq!(drawer_position(island, (440, 600), DockEdge::Bottom, 60), (740, 40));
        assert_eq!(drawer_position((0, 166, 520, 700), (440, 600), DockEdge::Left, 60), (60, 216));
        assert_eq!(drawer_position((1400, 166, 520, 700), (440, 600), DockEdge::Right, 60), (1420, 216));
    }
}
