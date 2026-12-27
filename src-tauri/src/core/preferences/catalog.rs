//! Settings of the island itself (look, shape, motion, behaviour). Modules add their own
//! sections through `IslandModule::settings_section`. Values are read by `src/shell/shellSettings.ts`.

use super::schema::build::{choice, field, order, range, text};
use super::schema::{ChoiceOption, Field, FieldKind, Section, TextSyntax};
use serde_json::json;

/// The island window is 520 px wide (tauri.conf.json); the open island must fit inside.
const MAX_ISLAND_WIDTH_PX: f64 = 500.0;

/// A screen the island can sit on, in the order the OS lists them.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Screen {
    pub width: u32,
    pub height: u32,
    pub primary: bool,
}

/// `screens` fills the "Écran" choice; it changes when a screen is plugged in or out.
/// `legacy_monitor` is the screen chosen before this setting existed: it stays the default.
pub fn shell_sections(screens: &[Screen], legacy_monitor: usize) -> Vec<Section> {
    vec![appearance(), shape(), position(screens, legacy_monitor), compact(), overview(), tabs(), motion(), behaviour()]
}

/// Values are the OS index as text ("0", "1"…), the same index the tray menu uses.
fn monitor_field(screens: &[Screen], legacy_monitor: usize) -> Field {
    let options = if screens.is_empty() {
        vec![ChoiceOption { value: "0".into(), label: "Écran principal".into() }]
    } else {
        screens
            .iter()
            .enumerate()
            .map(|(i, s)| ChoiceOption {
                value: i.to_string(),
                label: format!("Écran {} — {}×{}{}", i + 1, s.width, s.height, if s.primary { " (principal)" } else { "" }),
            })
            .collect()
    };
    let default = if legacy_monitor < options.len() { legacy_monitor.to_string() } else { "0".into() };
    field("Emplacement", "monitor", "Écran", FieldKind::Choice { options }, json!(default))
        .help("Aussi dans le menu de l'icône. Un écran débranché laisse la place à l'écran principal.")
}

/// Longest widget code accepted.
const MAX_WIDGET_CHARS: usize = 4000;
/// Starting point of the scriptable widget (same as `WIDGET_EXAMPLE` in src/modules/widget/sandbox.ts).
const WIDGET_EXAMPLE: &str = r#"// render(data) renvoie le texte à afficher (80 caractères au plus).
// data : time, date, hour, minute, weekday, music, timer, alert, battery { percent, charging }
function render(data) {
  const left = 18 - data.hour;
  if (left > 0) return `Encore ${left} h avant 18 h`;
  return data.music ? "Bonne écoute" : "Bonne soirée";
}"#;
/// Longest custom background accepted (a shader is a few lines).
const MAX_SHADER_CHARS: usize = 8000;
/// Starting point of the custom background; the island draws the same as the settings show.
const CUSTOM_SHADER: &str = "// uv : position de 0 à 1 · t : secondes · u_accent : couleur d'accent\nvec3 shade(vec2 uv, float t) {\n  float d = length(uv - 0.5);\n  float ring = 0.5 + 0.5 * sin(d * 18.0 - t * 2.0);\n  return u_accent * ring * (1.0 - d);\n}";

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
                choice(&[
                    ("graphite", "Graphite (sombre)"),
                    ("porcelain", "Porcelaine (clair)"),
                    ("ink", "Encre (noir OLED)"),
                    ("glass", "Verre"),
                    ("neon", "Néon"),
                    ("silk", "Soie"),
                ]),
                json!("graphite"),
            )
            .help("Encre : noir pur pour écrans OLED. Verre : effet « liquid glass » simulé. Néon : contour lumineux de la couleur d'accent. Soie : fond teinté par l'accent."),
            field("Matière", "glassTint", "Densité du verre", range(80.0, 98.0, 1.0, "%"), json!(90))
                .help("Plus bas, le bureau transparaît davantage (sans flou).")
                .when("material", json!("glass")),
            field("Matière", "glassGlow", "Lueur de la pochette", range(0.0, 60.0, 2.0, "%"), json!(34)).when("material", json!("glass")),
            field("Matière", "grain", "Grain", range(0.0, 12.0, 1.0, "%"), json!(7)).when("material", json!("glass")),
            field("Matière", "shadow", "Ombre portée", FieldKind::Toggle, json!(true)),
            field("Matière", "highContrast", "Contraste élevé", FieldKind::Toggle, json!(false))
                .help("Textes secondaires plus marqués."),
            field(
                "Fond animé",
                "background",
                "Fond",
                choice(&[
                    ("none", "Aucun"),
                    ("aurora", "Aurore"),
                    ("plasma", "Plasma"),
                    ("waves", "Vagues"),
                    ("nebula", "Nébuleuse"),
                    ("custom", "Personnalisé"),
                ]),
                json!("none"),
            )
            .help("Dessiné par la carte graphique, 30 images/s, en demi-résolution, teinté par la couleur d'accent."),
            field("Fond animé", "backgroundIntensity", "Intensité", range(5.0, 80.0, 5.0, "%"), json!(35)),
            field("Fond animé", "customShader", "Shader personnalisé (GLSL)", text(MAX_SHADER_CHARS, TextSyntax::Glsl), json!(CUSTOM_SHADER))
                .help("Écrivez une fonction vec3 shade(vec2 uv, float t) : uv va de 0 à 1, t compte les secondes, u_accent donne la couleur d'accent. Il tourne seulement dans la carte graphique, sans accès à vos fichiers.")
                .when("background", json!("custom")),
            field(
                "Compagnon",
                "companion",
                "Compagnon",
                choice(&[("none", "Aucun"), ("pip", "Pousse"), ("nimbus", "Nuage"), ("bolt", "Robot")]),
                json!("none"),
            )
            .help("Un petit personnage dans l'île au repos : il danse avec la musique, se concentre pendant un minuteur, s'inquiète quand la batterie est faible, somnole la nuit et se réjouit quand vous survolez l'île."),
            field("Compagnon", "companionBeside", "Rester à côté d'une activité", FieldKind::Toggle, json!(true))
                .help("Il se tient au bord gauche quand l'île affiche la musique ou un minuteur ; sinon il n'apparaît que quand l'île est vide. Sans effet si aucun compagnon n'est choisi."),
            field("Matière", "gpuSaver", "Économie GPU au repos", FieldKind::Toggle, json!(false))
                .help("Île fermée : plus de reflet flou de la pochette ni d'animation de fond."),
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
            field(
                "Texte",
                "font",
                "Police",
                choice(&[
                    ("inter", "Inter"),
                    ("system", "Segoe UI (système)"),
                    ("spaceGrotesk", "Space Grotesk"),
                    ("rajdhani", "Rajdhani"),
                    ("orbitron", "Orbitron"),
                    ("audiowide", "Audiowide"),
                    ("spaceMono", "Space Mono"),
                    ("dotMatrix", "Matrice de points"),
                    ("segments", "Afficheur 7 segments"),
                    ("retro", "Rétro années 80"),
                ]),
                json!("inter"),
            )
            .help("Les polices d'affichage (matrice, 7 segments, rétro) se lisent moins bien en petit."),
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

fn position(screens: &[Screen], legacy_monitor: usize) -> Section {
    Section {
        id: "position".into(),
        label: "Position".into(),
        icon: "move".into(),
        fields: vec![
            monitor_field(screens, legacy_monitor),
            field("Emplacement", "followCursor", "Suivre la souris d'un écran à l'autre", FieldKind::Toggle, json!(false))
                .help("L'île passe sur l'écran où se trouve la souris ; « Écran » sert alors au démarrage."),
            field(
                "Emplacement",
                "edge",
                "Bord de l'écran",
                choice(&[
                    ("top", "En haut"),
                    ("bottom", "En bas, au-dessus de la barre des tâches"),
                    ("left", "À gauche (pilule verticale)"),
                    ("right", "À droite (pilule verticale)"),
                ]),
                json!("top"),
            ),
            field("Emplacement", "horizontalOffset", "Décalage le long du bord", range(-400.0, 400.0, 4.0, "px"), json!(0))
                .help("En haut ou en bas : vers la gauche en négatif. À gauche ou à droite : vers le haut en négatif. L'île reste toujours sur l'écran."),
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
            item("showTimers", "Minuteurs").help("Le temps restant du minuteur en cours, puis l'alerte quand il se termine."),
            item("showAgents", "Agents").help("L'état des agents en cours."),
            item("showPrivacy", "Caméra et micro utilisés")
                .help("Une pastille verte (caméra) ou orange (micro) au bord de l'île, comme sur un téléphone. L'onglet Système doit être activé."),
        ],
    }
}

/// The first tab when no music plays: clock, battery ring, network rates.
fn overview() -> Section {
    let toggle = |group: &str, key: &str, label: &str, default: bool| field(group, key, label, FieldKind::Toggle, json!(default));
    Section {
        id: "overview".into(),
        label: "Vue d'ensemble".into(),
        icon: "clock".into(),
        fields: vec![
            field("Horloge", "clockStyle", "Style", choice(&[("digital", "Numérique"), ("analog", "À aiguilles")]), json!("digital")),
            toggle("Horloge", "showSeconds", "Secondes", false).help("Une aiguille ou des chiffres qui avancent chaque seconde."),
            toggle("Horloge", "showDate", "Date", true),
            toggle("Indicateurs", "showBattery", "Anneau de batterie", true)
                .help("Il pulse pendant la charge. L'onglet Système doit être activé."),
            toggle("Indicateurs", "showNetwork", "Débit réseau", true)
                .help("Descendant et montant, mesurés seulement pendant que la vue est ouverte."),
            toggle("Indicateurs", "showWeather", "Météo", false).help(
                "Température et ciel du lieu de votre connexion. Votre adresse IP est envoyée à geojs.io pour trouver la ville, puis la position à open-meteo.com, au plus une fois par demi-heure.",
            ),
            toggle("Indicateurs", "weatherInPill", "Température dans l'île fermée", true)
                .help("À côté de l'heure.")
                .when("showWeather", json!(true)),
            toggle("Widget", "widgetEnabled", "Widget scriptable", false).help(
                "Une ligne de texte calculée par votre propre code JavaScript. Il tourne à part (Web Worker), ne reçoit que l'heure, la batterie et ce que l'île affiche, et n'a ni accès au réseau, ni à vos fichiers, ni aux commandes de l'île.",
            ),
            field("Widget", "widgetCode", "Code", text(MAX_WIDGET_CHARS, TextSyntax::Javascript), json!(WIDGET_EXAMPLE))
                .help("Définissez render(data) et renvoyez un texte. Un calcul de plus d'une seconde est arrêté.")
                .when("widgetEnabled", json!(true)),
            field("Widget", "widgetInterval", "Rafraîchir toutes les", range(1.0, 60.0, 1.0, "s"), json!(5)).when("widgetEnabled", json!(true)),
            toggle("Widget", "widgetInPill", "Dans l'île fermée", false)
                .help("Son texte remplace l'heure quand rien d'autre n'est affiché.")
                .when("widgetEnabled", json!(true)),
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
                order(&[
                    ("lead", "Aperçu / Média"),
                    ("system", "Système"),
                    ("drop", "Dépôt"),
                    ("timers", "Minuteurs"),
                    ("notes", "Note"),
                    ("apps", "Apps"),
                    ("assistants", "Assistants"),
                    ("agents", "Agents"),
                ]),
                json!(["lead", "system", "drop", "timers", "notes", "apps", "assistants", "agents"]),
            )
            .help("De gauche à droite dans la barre.")
            .when("enabled", on()),
            field("Onglets affichés", "showSystem", "Système", FieldKind::Toggle, json!(true))
                .help("Volume, luminosité, batterie, réseau. L'activer démarre le module.")
                .when("enabled", on()),
            field("Onglets affichés", "showDrop", "Dépôt (étagère, presse-papier)", FieldKind::Toggle, json!(true))
                .help("Démarre l'étagère et le presse-papier.")
                .when("enabled", on()),
            field("Onglets affichés", "showTimers", "Minuteurs", FieldKind::Toggle, json!(true))
                .help("Minuteurs, Pomodoro et chronomètre.")
                .when("enabled", on()),
            field("Onglets affichés", "showNotes", "Note rapide", FieldKind::Toggle, json!(true)).when("enabled", on()),
            field("Onglets affichés", "showApps", "Apps épinglées", FieldKind::Toggle, json!(true)).when("enabled", on()),
            field("Onglets affichés", "showAssistants", "Assistants", FieldKind::Toggle, json!(true))
                .help("Vos assistants web, chacun dans un tiroir à côté de l'île (réglages : section Assistants).")
                .when("enabled", on()),
            field("Onglets affichés", "showAgents", "Agents", FieldKind::Toggle, json!(true))
                .help("Suit Claude Code : l'activer ajoute les hooks de l'île aux réglages de Claude Code.")
                .when("enabled", on()),
            field("Onglets affichés", "showInbox", "Bouton des notifications", FieldKind::Toggle, json!(true))
                .help("Une cloche à droite de la barre ouvre la liste des notifications (démarre le module).")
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
            field(
                "Ressort",
                "preset",
                "Style",
                choice(&[
                    ("spring", "Ressort"),
                    ("smooth", "Fluide"),
                    ("snappy", "Vif"),
                    ("elastic", "Élastique"),
                    ("custom", "Personnalisé"),
                ]),
                json!("spring"),
            )
            .when("level", json!("full")),
            field("Ressort", "springDuration", "Durée de la morphose", range(0.2, 0.8, 0.02, "s"), json!(0.42)).when("preset", json!("custom")),
            field("Ressort", "bounce", "Rebond", range(0.0, 0.4, 0.02, ""), json!(0.18))
                .help("0 : aucun dépassement ; 0,4 : très élastique.")
                .when("preset", json!("custom")),
            field("Ressort", "speed", "Vitesse", range(0.5, 2.0, 0.25, "×"), json!(1))
                .help("Au-dessus de 1, l'île s'ouvre et se referme plus vite.")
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
            field(
                "Gestes sur l'île fermée",
                "swipeAction",
                "Balayage horizontal",
                choice(&[("tabs", "Change d'onglet"), ("dismiss", "Fait disparaître l'île")]),
                json!("tabs"),
            )
            .help("Deux doigts sur le pavé tactile, ou molette inclinée. L'île revient par « Afficher l'île » dans la zone de notification."),
            field("Alertes", "hudPopups", "Alertes rapides dans la pilule", FieldKind::Toggle, json!(true))
                .help("Volume, luminosité, Verr. Maj, chargeur et nouvelles notifications s'affichent un instant."),
            field("Alertes", "agentPopup", "Signaler la fin d'un agent de code", FieldKind::Toggle, json!(true))
                .help("L'île fermée montre quelques secondes l'agent qui vient de terminer."),
            field("Alertes", "doNotDisturb", "Ne pas déranger", FieldKind::Toggle, json!(false))
                .help("Plus aucune alerte ni notification dans la pilule ; minuteurs et musique restent visibles."),
            field("Confidentialité", "hideFromCapture", "Masquer l'île des captures d'écran", FieldKind::Toggle, json!(false))
                .help("Elle n'apparaît plus dans les captures, les enregistrements ni les partages d'écran."),
            field("Fermeture", "autoCollapse", "Fermer quand la souris s'en va", FieldKind::Toggle, json!(true))
                .help("Sinon, l'île reste ouverte jusqu'au prochain clic."),
            field("Fermeture", "collapseDelay", "Fermer après", range(0.5, 6.0, 0.25, "s"), json!(1.5))
                .help("Délai après le départ de la souris.")
                .when("autoCollapse", json!(true)),
            field("Fermeture", "escapeCloses", "Échap referme l'île", FieldKind::Toggle, json!(true)),
            field("Windows", "autostart", "Lancer au démarrage de Windows", FieldKind::Toggle, json!(false)),
            field("Windows", "hideOnFullscreen", "Masquer pendant les applications plein écran", FieldKind::Toggle, json!(true))
                .help("Jeux, présentations et vidéos en plein écran."),
        ],
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    const SCREENS: [Screen; 2] = [
        Screen { width: 1920, height: 1080, primary: true },
        Screen { width: 2560, height: 1440, primary: false },
    ];

    fn shell_sections() -> Vec<Section> {
        super::shell_sections(&SCREENS, 0)
    }

    #[test]
    fn lists_the_screens_and_marks_the_primary_one() {
        let FieldKind::Choice { options } = monitor_field(&SCREENS, 0).kind else { panic!("a choice") };
        let labels: Vec<_> = options.iter().map(|o| (o.value.as_str(), o.label.as_str())).collect();
        assert_eq!(labels, [("0", "Écran 1 — 1920×1080 (principal)"), ("1", "Écran 2 — 2560×1440")]);
        let FieldKind::Choice { options } = monitor_field(&[], 0).kind else { panic!("a choice") };
        assert_eq!(options.len(), 1, "always one valid choice for the default");
    }

    #[test]
    fn keeps_the_old_tray_choice_as_default_while_that_screen_exists() {
        assert_eq!(monitor_field(&SCREENS, 1).default, json!("1"));
        assert_eq!(monitor_field(&SCREENS, 5).default, json!("0"));
    }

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
