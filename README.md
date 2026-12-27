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
| `npm run tauri build` | Construit l'appli autonome et son installeur (voir ci-dessous) |

Après `npm run tauri build` :
- l'appli seule : `src-tauri\target\release\ipsodynamic.exe` ;
- l'installeur : `src-tauri\target\release\bundle\nsis\ipsodynamic_<version>_x64-setup.exe` (installation pour
  ton compte, sans droits administrateur ; l'appli apparaît ensuite dans le menu Démarrer).

« `cargo` introuvable » (`program not found`) : le terminal a été ouvert avant l'installation de Rust.
Fermer puis rouvrir VS Code (ou le terminal) suffit ; dans le terminal déjà ouvert :
`$env:Path += ";$env:USERPROFILE\.cargo\bin"`.

## Utilisation

- **Survol** : l'île s'agrandit ; **clic** : elle s'ouvre ; elle se referme 1,5 s après le départ de la souris.
- **Icône de notification** : afficher/masquer, choix de l'écran, masquer en plein écran, démarrer avec Windows, quitter.
- **Réglages** (menu de l'icône › Réglages…, ou `ipsodynamic --settings`) : une fenêtre avec recherche,
  appliquée en direct à l'île :
  - *Apparence* : matière Graphite, Encre (noir OLED), Porcelaine (claire), Verre (« liquid glass »
    simulé, avec densité, lueur de la pochette et grain réglables), Néon (contour lumineux) ou Soie (fond
    teinté par l’accent) ; ombre ; contraste élevé ; économie GPU au repos ; accent Azur, Menthe, Ambre,
    Corail, Lilas, couleur de la pochette ou couleur personnalisée ; police Inter, Segoe UI, Space Grotesk,
    Rajdhani, Orbitron, Audiowide, Space Mono, matrice de points, afficheur 7 segments ou rétro (polices
    libres SIL OFL, chargées seulement si choisies) ; taille du texte ; *fond animé* dessiné par la
    carte graphique (aurore, plasma, vagues, nébuleuse, ou votre propre shader GLSL, vérifié pendant la
    frappe), avec son intensité ; *compagnon* : un petit personnage (pousse, nuage ou robot) dans l’île
    fermée, qui danse avec la musique, se concentre pendant un minuteur, s’inquiète quand la batterie
    est faible, somnole la nuit et se réjouit quand on survole l’île.
  - *Forme* : capsule flottante (quatre coins arrondis, écart réglable avec le haut de l'écran) ou
    encoche collée au bord ; pilule ou trait fin quand rien n'est affiché ; largeur et hauteur au repos,
    avec activité, au survol et ouverte ; arrondi des coins.
  - *Position* : écran (la liste suit les écrans branchés, le même choix que dans le menu de l'icône) ;
    suivre la souris d’un écran à l’autre ; en haut, en bas (au-dessus de la barre des tâches), à gauche
    ou à droite de l'écran (pilule verticale qui s’ouvre vers l’intérieur) ; décalage le long du bord.
  - *Île au repos* : ce que montre la pilule fermée (heure, musique, barres animées, notifications,
    volume et luminosité, agents) ; pastille verte quand une app utilise la caméra, orange pour le
    micro (lu dans les enregistrements de confidentialité de Windows, sans rien modifier).
  - *Vue d'ensemble* : horloge numérique ou à aiguilles, secondes, date, anneau de batterie qui
    pulse pendant la charge, débit réseau descendant et montant (mesuré seulement vue ouverte),
    météo en option (désactivée par défaut : l’adresse IP part chez geojs.io pour trouver la ville,
    la position chez open-meteo.com, au plus une fois par demi-heure ; un clic actualise) ;
    *widget scriptable* : une ligne calculée par votre code JavaScript (`render(data)`), exécuté à part
    dans un Web Worker sans réseau, sans fichiers ni commandes de l’île, arrêté s’il dépasse une seconde ;
    il peut remplacer l’heure dans l’île fermée.
  - *Onglets* : île ouverte en onglets, à la manière d'Obsidian Island : Aperçu (heure, date) ou
    Média pendant la lecture, puis Système, Dépôt (étagère, presse-papier), Minuteurs, Note, Apps,
    Assistants, Agents, et une cloche pour la liste des notifications. « Onglets affichés » est le seul endroit à
    régler : activer un onglet démarre aussi son module, et l'interrupteur reste éteint tant que le
    module est coupé (le menu de l'icône, › Modules, reste synchronisé).
    Réglable : page unique, onglet à l'ouverture (dernier utilisé, premier, le plus important),
    Média séparé ou à la place d'Aperçu, libellés, barre en haut ou en bas, flèches, retour au
    début, molette ou balayage horizontal, ordre et choix des onglets affichés.
  - *Mouvement* : animations complètes, réduites ou aucune ; style Ressort, Fluide, Vif, Élastique ou
    Personnalisé (durée et rebond réglables) ; vitesse de 0,5× à 2× ; fondu avec
    flou ; décalage entre sections. La préférence Windows « effets d'animation » limite au mode réduit.
  - *Comportement* : ouvrir au survol ; masquer l'île des captures d'écran ; bouton Réglages (roue crantée) dans l'île ouverte ; gestes sur
    l'île fermée (clic : ouvrir ou lecture/pause avec double-clic pour ouvrir ; clic du milieu :
    lecture/pause ; molette : volume ; balayage horizontal : onglet suivant ou faire disparaître l’île) ;
    fermeture automatique ou non, son délai, Échap pour refermer ; alertes rapides dans la pilule, fin
    d’un agent de code, « Ne pas déranger » ; lancer au démarrage de Windows, masquer en plein écran.
  - *À propos* : version, état de « Ne pas déranger », aide-mémoire des gestes tel que réglé, visite
    guidée, notification de test des agents, effacement de l’historique du presse-papiers.
- **Clic droit** sur l’île : lecture/pause, couper le son, ne pas déranger, réglages, masquer l’île.
- **Clavier** (après un clic sur l’île) : Échap referme, Ctrl+V dépose sur l’étagère les fichiers copiés
  dans l’Explorateur, Ctrl+Maj+D affiche un diagnostic (images/s, mémoire, mise à l’échelle, IPC).
  Chaque réglage a un bouton « valeur par défaut » ; chaque section et l'ensemble peuvent être rétablis.
  Les valeurs sont vérifiées côté Rust ; une valeur abîmée dans `config.json` revient à sa valeur par défaut.
- Décalage vertical : `topOffset` dans `config.json` (dossier `%APPDATA%\dev.ipsodynamic.app`).
- **Modules** (menu de l'icône) : tous désactivés par défaut.
  - **Assistants** : vos assistants web (Réglages › Assistants, une ligne « Nom | https://… » chacun,
    12 au maximum). Chacun s’ouvre dans son propre tiroir à côté de l’île ; un second clic le cache sans
    fermer la conversation. Les tiroirs n’ouvrent que des adresses https de la liste et n’ont aucun
    accès à l’île ni à vos fichiers.
  - **Lecture en cours** : titre, artiste, pochette et progression du lecteur que Windows considère
    actif (Spotify, navigateur, lecteur Windows…), avec lecture/pause, précédent, suivant. Rien n'est
    modifié en dehors du lecteur lui-même.
    *Paroles synchronisées* (activées par défaut, Réglages › Musique) : cherchées sur
    [LRCLIB](https://lrclib.net) — seuls le titre, l'artiste et la durée y sont envoyés — puis gardées
    sur le PC (dossier cache de l'app, `lyrics.json`). Trois lignes ou une seule, décalage réglable,
    texte non synchronisé en repli. Si rien n'est trouvé, un bouton ouvre la recherche Genius dans le
    navigateur (Genius ne propose ni paroles synchronisées ni API de paroles : rien n'y est lu).
  - **Système** : quand le volume ou la luminosité change, l'île affiche un indicateur pendant ~1,6 s.
    L'onglet Système a deux vues. *Matériel* : curseurs de volume (et couper le son) et de luminosité
    de l'écran intégré, puis des tuiles processeur, mémoire, batterie (charge et santé) et réseau
    (Wi-Fi, Ethernet ou hors ligne, débit descendant et montant). *Mixeur* : le volume de chaque app
    qui a du son ouvert, avec couper le son par app. Un vumètre suit le niveau de sortie (il lit le
    niveau, jamais le son). La hauteur de l'onglet suit exactement ce qui est affiché : sans batterie
    ni luminosité (PC fixe), il rapetisse ; aucune barre de défilement : chaque onglet prend la
    hauteur de son contenu. Les mesures détaillées ne tournent que pendant que l'onglet est ouvert.
    *Sorties* : les sorties audio (haut-parleurs, casque…) ; un clic choisit celle de toutes les apps,
    comme dans les paramètres de son de Windows. Île fermée : une courte alerte quand le chargeur est
    branché ou débranché, quand la batterie passe sous le seuil choisi, et pour Verr. Maj.
    Réglages › Système : chaque curseur, tuile, vue et alerte s'affiche ou non, débit en octets ou
    en bits, apps silencieuses visibles ou non, vraies icônes des apps du mixeur, seuil de batterie faible.
    L'OSD natif de Windows s'affiche toujours en parallèle.
  - **Presse-papier** : l'île ouverte montre tes dernières copies de texte ; un clic en recopie une,
    la croix en oublie une, « Tout effacer » vide tout. L'historique reste en mémoire uniquement
    (rien n'est écrit sur le disque) et disparaît quand on désactive le module ou qu'on quitte.
    Les copies marquées « à ne pas enregistrer » (gestionnaires de mots de passe) sont ignorées.
  - **Étagère** : glisse un fichier ou un dossier sur la pilule pour le garder sous la main, puis
    fais glisser sa tuile vers un dossier ou une application pour l'y **copier** (l'original n'est
    jamais déplacé). L'étagère ne garde que le chemin ; elle se vide quand on désactive le module.
    *ZIP* regroupe tout dans une nouvelle archive « Dépôt AAAA-MM-JJ.zip » de Téléchargements
    (jamais écrasée), qui rejoint l'étagère ; les fichiers d'origine sont seulement lus.
  - **Notifications** : montre les notifications Windows des applications que tu choisis (aucune par
    défaut) dans le menu de l'icône : Notifications › Applications suivies (la liste se remplit avec les
    applications qui envoient des notifications). Le même menu, comme Réglages › Notifications, règle ce qui
    s'affiche : app, titre et début du texte, app et titre, ou nom de l'app seulement. Lecture seule : rien n'est supprimé ni modifié côté
    Windows, rien n'est enregistré sur le disque à part tes choix. Si les notifications sont désactivées
    dans Paramètres › Système › Notifications, Windows n'en produit plus et l'île n'a rien à montrer.
  - **Minuteurs** (onglet Minuteurs, module à activer dans le menu de l'icône) : minuteurs rapides
    (1, 5, 15, 25 min) ou durée choisie avec « - / + », cycle Pomodoro (travail puis pause enchaînée
    toute seule), +1 min, pause, remise à zéro, et un chronomètre. L'île fermée montre le temps restant du
    prochain minuteur ; à la fin, un carillon sonne et l'île affiche une alerte. Réglages › Minuteurs :
    durées du Pomodoro, durée proposée, carillon et son volume, durée de l'alerte. Tout reste dans la
    fenêtre de l'île : rien n'est enregistré, et les minuteurs s'arrêtent si le module est désactivé.
  - **Note rapide** (onglet Note, module à activer) : une zone de texte pour une idée ou une liste,
    enregistrée toute seule un instant après la frappe (dans `config.json`, 4 000 caractères au plus).
    « Effacer » peut être annulé quelques secondes. Réglages › Note rapide : taille du texte, police à
    chasse fixe.
  - **Apps épinglées** (onglet Apps) : une grille de 18 tuiles au plus. Une tuile ouvre une adresse web,
    un lien d'app Windows (`ms-settings:`, `spotify:`…), un programme ou un raccourci que tu as choisi, ou
    les outils intégrés (VS Code, terminal). « Ajouter » propose des suggestions et un champ nom + cible ;
    déposer un `.exe`, `.lnk` ou `.url` sur l'île pendant que l'onglet Apps est ouvert l'épingle (sinon
    le fichier va sur l'Étagère). Glisser une tuile la range (ou Alt + flèches), la croix la retire,
    « Rétablir » remet les tuiles de départ. Réglages › Apps : nombre de tuiles par ligne (4 à 8), noms
    sous les tuiles, et « Utiliser les vraies icônes » (désactivé par défaut) qui demande à Windows l'icône
    des programmes et raccourcis épinglés et de VS Code ; elle reste en mémoire, rien n'est enregistré. Aucun dossier n'est listé ni ouvert ; les cibles dangereuses
    (`file:`, `javascript:`, `shell:`…) sont refusées.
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
  core/        config, géométrie, fenêtre de l'île, contrat de module, état partagé,
               preferences/ (schéma des réglages + catalogue), fenêtre de réglages
  modules/     une fonctionnalité = un dossier + une ligne dans all()
  commands/    pont Tauri : valide les entrées de l'interface et délègue
src/
  core/        types, géométrie pure, client IPC typé
  shell/       l'île : useIsland (contrôleur) + Island (affichage seul), thème (theme.css),
               ressorts (motion.ts), réglages lus et appliqués (shellSettings, useShellSettings)
  settings/    fenêtre de réglages générique : dessine ce que décrit le schéma Rust
```

Design : `PRODUCT.md` (pour qui, principes) et `DESIGN.md` (matières, couleurs, typo Inter, icônes
Lucide, mouvement). Les modules n'écrivent jamais de couleur en dur : ils utilisent les jetons de
`src/shell/theme.css`.

Ajouter un réglage = une ligne dans `core/preferences/catalog.rs` (ou `settings_section()` d'un
module) : la fenêtre de réglages l'affiche, Rust le valide et l'enregistre sous `moduleSettings.<section>`.

Règles : chaque module est désactivé par défaut (`config.json` dans le dossier de config de
l'appli) ; aucune logique métier dans les composants React.
