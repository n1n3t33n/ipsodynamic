# ipsodynamic — système de design

Référence de l'apparence. Les valeurs vivent dans `src/shell/theme.css` (couleurs, matières,
typo, rayons) et `src/shell/motion.ts` (ressorts) ; ce document explique les choix.
Contexte produit : `PRODUCT.md`.

## Idée directrice : un galet de graphite
L'île est un objet, pas une fenêtre : une capsule sombre, dense, aux bords légèrement polis,
qui change de taille comme une goutte. Une seule couleur d'accent, utilisée avec parcimonie
(progression, état actif, focus). Le reste est en niveaux du texte.

## Réglables
Presque tout ce qui suit se règle dans la fenêtre Réglages (`core/preferences/catalog.rs`) : les
valeurs ci-dessous sont les valeurs par défaut. L'île et la fenêtre lisent les mêmes jetons.

## Matières (`data-theme` sur `<html>`)
| Matière | Usage | Surface |
|---|---|---|
| **Graphite** (défaut) | usage courant, éditeur sombre derrière | noir fumé #0c0c0e, liseré 1 px clair à 8 % |
| **Encre** | écrans OLED, nuit | noir pur, sans ombre ni liseré |
| **Porcelaine** | bureau clair, journée | blanc cassé #f5f5f7, texte presque noir |
| **Verre** | effet « liquid glass » simulé | teinte fumée translucide 90 %, reflet en haut, liseré lumineux, grain, pochette floutée en fond quand un média joue |

Le verre est **simulé** : une page transparente ne peut pas flouter le bureau. L'opacité reste
assez forte pour que le texte garde un contraste ≥ 4,5:1 quel que soit le fond.

Toutes les teintes secondaires dérivent du texte par `color-mix()` (`--fill-1` à `--fill-3`,
`--fg-muted`, `--hairline`) : un module n'écrit jamais de couleur en dur, et chaque matière
fonctionne sans retouche des modules.

## Accent (`data-accent`)
Azur (défaut), Menthe, Ambre, Corail, Lilas, **Personnalisé** (sélecteur de couleur), ou **Pochette** : la couleur dominante de la
pochette en cours, ramenée dans une plage de luminosité lisible. Couleurs d'état distinctes de
l'accent : `--status-info/success/warning/neutral`.

## Typographie
Inter Variable (licence OFL, embarquée). Échelle : 11 / 12 / 13 / 15 px ; graisses 450, 550,
650. Chiffres tabulaires pour les durées, pourcentages et heures. Approche optique −0,01 em
au-dessus de 13 px.

## Icônes
Lucide (licence ISC), trait 1,75, tailles 14 / 16 / 18 px. Aucun emoji ni caractère Unicode
ne tient lieu d'icône. Une icône seule dans un bouton porte un `aria-label`.

## Formes et espaces
Pilule : rayon = demi-hauteur. Île ouverte : rayon 30 px. Contrôles : 10 px. Espacements sur
une base 4 px (4, 6, 8, 12, 16, 22).

## Mouvement
- **Morphose de l'île** (pilule ↔ survol ↔ ouverte) : ressort, durée visuelle 0,42 s, rebond
  0,18. Interruptible : un ressort repart de sa vitesse courante.
- **Changement de contenu** dans la pilule : fondu enchaîné avec flou (6 px → 0) et légère
  échelle (0,96 → 1), 0,22 s à l'entrée, 0,14 s à la sortie.
- **Panneaux** à l'ouverture : apparition décalée de 40 ms.
- **Retour au toucher** : boutons 0,96 à l'appui, 120 ms.
- **Animations réduites** (réglage ou préférence Windows) : plus de mouvement ni d'échelle,
  seulement des fondus courts.
