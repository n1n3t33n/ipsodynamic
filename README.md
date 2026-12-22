# ipsodynamic

Île dynamique (« Dynamic Island ») pour Windows — Tauri 2 (Rust) + React/TypeScript.
Plan complet et avancement : [ROADMAP.md](ROADMAP.md).

## Prérequis

- Visual Studio Build Tools, charge « Développement Desktop en C++ »
- Rust (rustup, toolchain `stable-x86_64-pc-windows-msvc`)
- Node.js 20+
- Éditeur conseillé : VS Code + extensions Tauri et rust-analyzer

## Commandes

| Commande | Effet |
|---|---|
| `npm install` | Installe les dépendances de l'interface |
| `npm run tauri dev` | Lance l'île en mode développement (rechargement à chaud) |
| `npm test` | Tests de l'interface (Vitest) |
| `cd src-tauri && cargo test` | Tests du moteur Rust |
| `npm run tauri build` | Construit l'installeur Windows |

## Utilisation

- **Survol** : l'île s'agrandit ; **clic** : elle s'ouvre ; elle se referme 1,5 s après le départ de la souris.
- **Icône de notification** : afficher/masquer, choix de l'écran, masquer en plein écran, démarrer avec Windows, quitter.
- **Apparence** (menu de l'icône) : matière *Graphite* (défaut), *Encre* (noir OLED), *Porcelaine*
  (claire) ou *Verre* (effet « liquid glass » simulé : la pochette en cours luit à travers la surface) ;
  couleur d'accent Azur, Menthe, Ambre, Corail, Lilas ou *couleur de la pochette* ; animations complètes
  ou réduites (la préférence Windows « effets d'animation » est aussi respectée). Détails : `DESIGN.md`.
- Décalage vertical : `topOffset` dans `config.json` (dossier `%APPDATA%\dev.ipsodynamic.app`).
- **Modules** (menu de l'icône) : tous désactivés par défaut.
  - **Lecture en cours** : titre, artiste, pochette et progression du lecteur que Windows considère
    actif (Spotify, navigateur, lecteur Windows…), avec lecture/pause, précédent, suivant. Rien n'est
    modifié en dehors du lecteur lui-même.
  - **Système** : quand le volume ou la luminosité change, l'île affiche un indicateur pendant ~1,6 s.
    Ouverte, elle montre une ligne d'état : volume réglable (curseur + couper le son), luminosité de
    l'écran intégré, batterie, Wi-Fi (le nom du réseau n'apparaît que si Windows l'autorise).
    L'OSD natif de Windows s'affiche toujours en parallèle.
  - **Presse-papier** : l'île ouverte montre tes dernières copies de texte ; un clic en recopie une,
    la croix en oublie une, « Tout effacer » vide tout. L'historique reste en mémoire uniquement
    (rien n'est écrit sur le disque) et disparaît quand on désactive le module ou qu'on quitte.
    Les copies marquées « à ne pas enregistrer » (gestionnaires de mots de passe) sont ignorées.
  - **Étagère** : glisse un fichier ou un dossier sur la pilule pour le garder sous la main, puis
    fais glisser sa tuile vers un dossier ou une application pour l'y **copier** (l'original n'est
    jamais déplacé). L'étagère ne garde que le chemin ; elle se vide quand on désactive le module.
  - **Notifications** : montre les notifications Windows des applications que tu choisis (aucune par
    défaut) dans le menu de l'icône : Notifications › Applications suivies (la liste se remplit avec les
    applications qui envoient des notifications). Le même menu règle ce qui s'affiche : app, titre et début
    du texte, app et titre, ou nom de l'app seulement. Lecture seule : rien n'est supprimé ni modifié côté
    Windows, rien n'est enregistré sur le disque à part tes choix. Si les notifications sont désactivées
    dans Paramètres › Système › Notifications, Windows n'en produit plus et l'île n'a rien à montrer.
  - **Raccourcis** : en bas de l'île ouverte, un bouton par sous-dossier de `~/school/VS_CODE` (12 au
    plus) l'ouvre dans VS Code ; deux boutons ouvrent VS Code seul et un terminal (Windows Terminal, sinon
    PowerShell). Autre dossier : `"moduleSettings": { "shortcuts": { "roots": ["D:\\code"] } }` dans `config.json`.
  - Plusieurs modules actifs : l'île montre d'abord le plus important (Claude qui attend ton accord >
    musique en cours > Claude au travail > musique en pause), et les empile quand elle est ouverte.
  - **Suivi de Claude Code** : à l'activation, ajoute des hooks HTTP dans `~/.claude/settings.json`
    (ou `$CLAUDE_CONFIG_DIR/settings.json`) après une sauvegarde `settings.json.ipsodynamic-<date>.bak` ;
    à la désactivation, les retire. L'île affiche chaque session : en cours (bleu), attend ton accord
    (orange clignotant), terminé (vert). Elle ne lit ni tes prompts ni le contenu des commandes, et ne
    répond jamais à la place de Claude Code. Les hooks n'existent que pendant que l'île tourne : ils sont
    retirés quand tu quittes l'île (et remis au démarrage). Si l'île plante, ils restent jusqu'au prochain
    démarrage ; Claude Code continue normalement en attendant. Les 5 dernières sauvegardes sont gardées.
- ⚠️ « Démarrer avec Windows » en mode `tauri dev` enregistre l'exécutable de développement : à n'activer qu'avec la version installée.

## Architecture

```
src-tauri/src/
  core/        config, géométrie, fenêtre de l'île, contrat de module, état partagé
  modules/     une fonctionnalité = un dossier + une ligne dans all()
  commands/    pont Tauri : valide les entrées de l'interface et délègue
src/
  core/        types, géométrie pure, client IPC typé
  shell/       l'île : useIsland (contrôleur) + Island (affichage seul), thème (theme.css),
               ressorts (motion.ts), apparence (useAppearance)
```

Design : `PRODUCT.md` (pour qui, principes) et `DESIGN.md` (matières, couleurs, typo Inter, icônes
Lucide, mouvement). Les modules n'écrivent jamais de couleur en dur : ils utilisent les jetons de
`src/shell/theme.css`.

Règles : chaque module est désactivé par défaut (`config.json` dans le dossier de config de
l'appli) ; aucune logique métier dans les composants React.
