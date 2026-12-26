//! Settings of the island itself (look, shape, motion, behaviour). Modules add their own
//! sections through `IslandModule::settings_section`. Values are read by `src/shell/shellSettings.ts`.

use super::schema::build::{choice, field, order, range};
use super::schema::{FieldKind, Section};
use serde_json::json;

/// The island window is 520 px wide (tauri.conf.json); the open island must fit inside.
const MAX_ISLAND_WIDTH_PX: f64 = 500.0;

pub fn shell_sections() -> Vec<Section> {
    vec![appearance(), shape(), position(), compact(), tabs(), motion(), behaviour()]
}

fn appearance() -> Section {
    Section {
        id: "appearance".into(),
        label: "Apparence".into(),
        icon: "palette".into(),
        fields: vec![
            field(
                "Matière",
                "material",
                "Matière",
                choice(&[("graphite", "Graphite"), ("ink", "Encre"), ("porcelain", "Porcelaine"), ("glass", "Verre")]),
                json!("graphite"),
            )
            .help("Encre : noir pur pour écrans OLED. Verre : effet « liquid glass » simulé."),
            field("Matière", "glassTint", "Densité du verre", range(80.0, 98.0, 1.0, "%"), json!(90))
                .help("Plus bas, le bureau transparaît davantage (sans flou).")
                .when("material", json!("glass")),
            field("Matière", "glassGlow", "Lueur de la pochette", range(0.0, 60.0, 2.0, "%"), json!(34)).when("material", json!("glass")),
            field("Matière", "grain", "Grain", range(0.0, 12.0, 1.0, "%"), json!(7)).when("material", json!("glass")),
            field("Matière", "shadow", "Ombre portée", FieldKind::Toggle, json!(true)),
            field(
                "Couleur",
                "accent",
                "Accent",
                choice(&[
                    ("azure", "Azur"),
                    ("mint", "Menthe"),
                    ("amber", "Ambre"),
                    ("coral", "Corail"),
                    ("lilac", "Lilas"),
                    ("artwork", "Pochette"),
                    ("custom", "Personnalisé"),
                ]),
                json!("azure"),
            )
            .help("« Pochette » reprend la couleur dominante de la musique en cours."),
            field("Couleur", "customAccent", "Couleur personnalisée", FieldKind::Color, json!("#4ba3ff")).when("accent", json!("custom")),
            field("Texte", "font", "Police", choice(&[("inter", "Inter"), ("system", "Segoe UI (système)")]), json!("inter")),
            field("Texte", "textScale", "Taille du texte", range(90.0, 110.0, 5.0, "%"), json!(100))
                .help("Les hauteurs des sections restent fixes : au-delà de 110 %, le texte serait coupé."),
        ],
    }
}

fn shape() -> Section {
    Section {
        id: "island".into(),
        label: "Forme".into(),
        icon: "rectangle-horizontal".into(),
        fields: vec![
            field(
                "Style",
                "style",
                "Style de l'île",
                choice(&[("capsule", "Capsule flottante"), ("notch", "Encoche collée au bord")]),
                json!("capsule"),
            )
            .help("La capsule a ses quatre coins arrondis, comme sur iPhone ; l'encoche descend du bord de l'écran."),
            field("Style", "topGap", "Écart avec le haut de l'écran", range(0.0, 16.0, 1.0, "px"), json!(8))
                .when("style", json!("capsule")),
            field("Au repos", "idleStyle", "Quand rien n'est affiché", choice(&[("pill", "Pilule"), ("line", "Trait fin")]), json!("pill"))
                .help("Le trait reprend sa forme au survol. Il n'apparaît que si la pilule est vide (heure masquée dans Île au repos)."),
            field("Au repos", "idleWidth", "Largeur au repos", range(120.0, 280.0, 4.0, "px"), json!(196)),
            field("Au repos", "activeWidth", "Largeur avec activité", range(220.0, 420.0, 4.0, "px"), json!(300))
                .help("Quand un module affiche quelque chose (musique, volume…)."),
            field("Au repos", "pillHeight", "Hauteur", range(26.0, 42.0, 1.0, "px"), json!(34)),
            field("Au survol", "hoverWidth", "Largeur au survol", range(280.0, MAX_ISLAND_WIDTH_PX, 4.0, "px"), json!(360)),
            field("Au survol", "hoverHeight", "Hauteur au survol", range(40.0, 84.0, 2.0, "px"), json!(62)),
            field("Au survol", "showIdleName", "Afficher le nom au survol", FieldKind::Toggle, json!(true))
                .help("Quand aucun module n'a rien à montrer."),
            field("Ouverte", "expandedWidth", "Largeur ouverte", range(380.0, MAX_ISLAND_WIDTH_PX, 4.0, "px"), json!(480)),
            field("Ouverte", "openRadius", "Arrondi des coins", range(14.0, 40.0, 2.0, "px"), json!(30)),
        ],
    }
}

fn position() -> Section {
    Section {
        id: "position".into(),
        label: "Position".into(),
        icon: "move".into(),
        fields: vec![
            field(
                "Emplacement",
                "edge",
                "Bord de l'écran",
                choice(&[("top", "En haut"), ("bottom", "En bas, au-dessus de la barre des tâches")]),
                json!("top"),
            ),
            field("Emplacement", "horizontalOffset", "Décalage horizontal", range(-400.0, 400.0, 4.0, "px"), json!(0))
                .help("Vers la gauche en négatif, vers la droite en positif. L'île reste toujours sur l'écran."),
        ],
    }
}

/// What the closed pill may show. A file dragged over the island always shows its drop hint.
fn compact() -> Section {
    let item = |key: &str, label: &str| field("Éléments affichés", key, label, FieldKind::Toggle, json!(true));
    Section {
        id: "compact".into(),
        label: "Île au repos".into(),
        icon: "rectangle-ellipsis".into(),
        fields: vec![
            item("showTime", "Heure").help("Quand rien d'autre n'est à afficher."),
            item("showMedia", "Musique en cours").help("Pochette et titre pendant la lecture."),
            item("showVisualizer", "Barres animées")
                .help("Petites barres qui bougent pendant la lecture (décoratives, elles ne suivent pas le son).")
                .when("showMedia", json!(true)),
            item("showNotifications", "Nouvelles notifications").help("Aperçu de la notification qui vient d'arriver."),
            item("showSystem", "Volume et luminosité").help("Le niveau quand vous le changez."),
            item("showAgents", "Agents").help("L'état des agents en cours."),
        ],
    }
}

fn tabs() -> Section {
    let on = || json!(true);
    Section {
        id: "tabs".into(),
        label: "Onglets".into(),
        icon: "panels-top-left".into(),
        fields: vec![
            field("Onglets", "enabled", "Île ouverte en onglets", FieldKind::Toggle, json!(true))
                .help("Sinon, tous les modules sont empilés comme une seule page."),
            field(
                "Onglets",
                "defaultTab",
                "Onglet à l'ouverture",
                choice(&[("last", "Le dernier utilisé"), ("first", "Le premier"), ("auto", "Le plus important")]),
                json!("last"),
            )
            .help("« Le plus important » ouvre par exemple Agents quand un agent attend une réponse.")
            .when("enabled", on()),
            field(
                "Onglets",
                "mediaSlot",
                "Onglet Média",
                choice(&[("replace", "Remplace Aperçu pendant la lecture"), ("separate", "Onglet séparé")]),
                json!("replace"),
            )
            .help("Par défaut, le premier onglet montre la musique en cours, sinon l'heure et la date.")
            .when("enabled", on()),
            field(
                "Barre",
                "labels",
                "Libellés",
                choice(&[("icons", "Icônes seules"), ("active", "Onglet actif"), ("all", "Tous")]),
                json!("active"),
            )
            .when("enabled", on()),
            field("Barre", "position", "Position de la barre", choice(&[("top", "En haut"), ("bottom", "En bas")]), json!("top"))
                .when("enabled", on()),
            field("Barre", "arrows", "Flèches précédent / suivant", FieldKind::Toggle, json!(true)).when("enabled", on()),
            field("Barre", "wrap", "Revenir au début après le dernier onglet", FieldKind::Toggle, json!(true))
                .when("enabled", on()),
            field("Barre", "wheelSwitch", "Changer d'onglet à la molette", FieldKind::Toggle, json!(true))
                .help("Molette sur la barre, ou balayage horizontal du pavé tactile sur l'île.")
                .when("enabled", on()),
            field(
                "Ordre",
                "order",
                "Ordre des onglets",
                order(&[("lead", "Aperçu / Média"), ("system", "Système"), ("drop", "Dépôt"), ("apps", "Apps"), ("agents", "Agents")]),
                json!(["lead", "system", "drop", "apps", "agents"]),
            )
            .help("De gauche à droite dans la barre.")
            .when("enabled", on()),
            field("Onglets affichés", "showSystem", "Système", FieldKind::Toggle, json!(true)).when("enabled", on()),
            field("Onglets affichés", "showDrop", "Dépôt (étagère, presse-papier)", FieldKind::Toggle, json!(true)).when("enabled", on()),
            field("Onglets affichés", "showApps", "Apps", FieldKind::Toggle, json!(true)).when("enabled", on()),
            field("Onglets affichés", "showAgents", "Agents", FieldKind::Toggle, json!(true)).when("enabled", on()),
            field("Onglets affichés", "showInbox", "Bouton des notifications", FieldKind::Toggle, json!(true))
                .help("Une cloche à droite de la barre ouvre la liste des notifications.")
                .when("enabled", on()),
        ],
    }
}

fn motion() -> Section {
    Section {
        id: "motion".into(),
        label: "Mouvement".into(),
        icon: "sparkles".into(),
        fields: vec![
            field(
                "Animations",
                "level",
                "Animations",
                choice(&[("full", "Complètes"), ("reduced", "Réduites"), ("off", "Aucune")]),
                json!("full"),
            )
            .help("Le réglage Windows « Effets d'animation » désactivé force le mode réduit."),
            field("Ressort", "springDuration", "Durée de la morphose", range(0.2, 0.8, 0.02, "s"), json!(0.42)).when("level", json!("full")),
            field("Ressort", "bounce", "Rebond", range(0.0, 0.4, 0.02, ""), json!(0.18))
                .help("0 : aucun dépassement ; 0,4 : très élastique.")
                .when("level", json!("full")),
            field("Contenu", "contentBlur", "Fondu avec flou", FieldKind::Toggle, json!(true))
                .help("Le texte de la pilule apparaît en sortant d'un flou.")
                .when("level", json!("full")),
            field("Contenu", "stagger", "Décalage entre sections", range(0.0, 0.12, 0.01, "s"), json!(0.04)).when("level", json!("full")),
        ],
    }
}

fn behaviour() -> Section {
    Section {
        id: "behavior".into(),
        label: "Comportement".into(),
        icon: "mouse-pointer-click".into(),
        fields: vec![
            field("Ouverture", "openOnHover", "Ouvrir au survol", FieldKind::Toggle, json!(false))
                .help("Sinon, le survol agrandit la pilule et un clic l'ouvre."),
            field("Île ouverte", "settingsButton", "Bouton Réglages dans l'île", FieldKind::Toggle, json!(true))
                .help("Une roue crantée à droite de la barre ouvre cette fenêtre."),
            field(
                "Gestes sur l'île fermée",
                "clickAction",
                "Clic",
                choice(&[("open", "Ouvre l'île"), ("playPause", "Lecture / pause (double-clic pour ouvrir)")]),
                json!("open"),
            ),
            field(
                "Gestes sur l'île fermée",
                "middleClick",
                "Clic du milieu",
                choice(&[("playPause", "Lecture / pause"), ("open", "Ouvre l'île"), ("none", "Rien")]),
                json!("playPause"),
            ),
            field("Gestes sur l'île fermée", "pillWheel", "Molette", choice(&[("volume", "Règle le volume"), ("none", "Rien")]), json!("volume"))
                .help("Ouverte, la molette change d'onglet (réglable dans Onglets)."),
            field("Fermeture", "autoCollapse", "Fermer quand la souris s'en va", FieldKind::Toggle, json!(true))
                .help("Sinon, l'île reste ouverte jusqu'au prochain clic."),
            field("Fermeture", "collapseDelay", "Fermer après", range(0.5, 6.0, 0.25, "s"), json!(1.5))
                .help("Délai après le départ de la souris.")
                .when("autoCollapse", json!(true)),
        ],
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn ids_and_keys_are_unique() {
        let sections = shell_sections();
        let ids: HashSet<_> = sections.iter().map(|s| &s.id).collect();
        assert_eq!(ids.len(), sections.len());
        for section in &sections {
            let keys: HashSet<_> = section.fields.iter().map(|f| &f.key).collect();
            assert_eq!(keys.len(), section.fields.len(), "duplicate key in {}", section.id);
        }
    }

    #[test]
    fn every_default_is_valid() {
        for section in shell_sections() {
            for field in &section.fields {
                assert_eq!(field.validate(&field.default).as_ref(), Ok(&field.default), "{}.{}", section.id, field.key);
            }
        }
    }

    #[test]
    fn conditions_point_to_existing_fields() {
        for section in shell_sections() {
            for field in section.fields.iter().filter_map(|f| f.visible_when.as_ref()) {
                assert!(section.fields.iter().any(|f| f.key == field.key), "{} → {}", section.id, field.key);
            }
        }
    }
}
