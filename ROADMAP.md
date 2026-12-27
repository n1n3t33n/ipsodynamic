# ipsodynamic — Roadmap

> Liste détaillée des options encore à reproduire : [docs/PARITE.md](docs/PARITE.md).

Île dynamique (« Dynamic Island ») pour Windows, écrite par nous, adaptée à ce PC.

## Règle de départ : conception propre (« clean-room »)

Obsidian Island (Shivansh Rai) n'a ni code source public ni licence : son code, son design,
ses textes et ses images restent la propriété de son auteur.

- On **ne copie rien** de son binaire : ni JS/CSS extrait, ni textes, ni images, ni noms.
- On **réutilise ce qui est libre** : l'idée (une île en haut de l'écran), les API Windows
  publiques, les bibliothèques open source (Tauri, React…), les polices sous licence libre
  installées depuis npm.
- L'analyse REA sert uniquement de **cahier des charges fonctionnel** (quoi faire, quelles
  API Windows existent), jamais de source de code.

## Stack

| Couche | Choix | Rôle |
|---|---|---|
| Moteur | Rust + Tauri 2 | Fenêtre transparente, accès aux API Windows |
| Interface | React + TypeScript + Vite + Tailwind | L'île, les panneaux |
| Windows | crate `windows` (WinRT + Win32) | Médias, volume, notifications… |

## Architecture modulaire

Principe : **chaque fonctionnalité est un module isolé**, activable/désactivable dans la
config. Aucune logique métier dans les composants React : ils affichent, les services décident.

```
ipsodynamic/
├─ src-tauri/src/
│  ├─ main.rs              # démarrage seulement
│  ├─ core/                # fenêtre, config, bus d'événements, registre de modules
│  ├─ modules/
│  │  ├─ media/            # lecture en cours + contrôles
│  │  ├─ system/           # volume, luminosité, batterie, Wi-Fi
│  │  ├─ clipboard/        # historique presse-papier
│  │  ├─ notifications/    # notifications Windows
│  │  ├─ shelf/            # étagère de fichiers (glisser-déposer)
│  │  └─ agents/           # suivi Claude Code (hooks)
│  └─ commands/            # pont Tauri : fines couches qui appellent les modules
└─ src/                    # interface
   ├─ core/                # client IPC typé, store d'état
   ├─ features/<module>/   # services (logique) + composants (affichage) par module
   └─ shell/               # l'île elle-même (formes, animations)
```

Contrat de module (Rust) : `id`, `start()`, `stop()`, `commands`, événements émis.
Ajouter une fonctionnalité = ajouter un dossier, sans toucher au reste.

## Phases

### Phase 0 — Préparer le poste (½ journée) ✅
- [x] Installer Visual Studio Build Tools, charge « Développement Desktop en C++ »
- [x] Installer Rust via rustup (cible `x86_64-pc-windows-msvc`)
- [x] Vérifier WebView2 (déjà présent sur Windows 11)
- [x] `git init` **dans ce dossier** (le dépôt Git du dossier personnel ne doit pas l'englober)
- Critère : `cargo --version` et `node --version` répondent.

### Phase 1 — Squelette (1 jour) ✅
- [x] Créer l'app Tauri 2 + React + TS
- [x] Fenêtre sans bordure, transparente, toujours au-dessus, centrée en haut, hors barre des tâches
- [x] Clics qui traversent l'espace vide autour de l'île
- [x] Registre de modules + fichier de config (modules activés, écran, position)
- Critère : une pilule noire en haut de l'écran, qui ne bloque pas la souris ailleurs.

### Phase 2 — L'île (2 jours) ✅
- [x] États : compacte → survol → étendue, animations fluides
- [x] Choix de l'écran, décalages, masquage en plein écran
- [x] Icône dans la zone de notification (quitter, réglages, démarrage auto)
- Critère : l'île s'ouvre/se ferme proprement sur ton écran.

### Phase 3 — Module Médias (2 jours) ✅
- [x] Titre/artiste/pochette via `GlobalSystemMediaTransportControlsSessionManager`
- [x] Lecture/pause/suivant/précédent, position
- Critère : contrôler Spotify/YouTube depuis l'île.

### Phase 4 — Module Système (2 jours) ✅
- [x] Volume (Core Audio), luminosité (WMI, écran intégré), batterie, Wi-Fi
- [x] Affichage maison (OSD) lors des changements de volume/luminosité
- [x] Onglet Système façon Obsidian Island : luminosité réglable, processeur, mémoire, santé de la
  batterie, réseau et débit, vumètre de sortie, mixeur par application ; hauteur calculée d'après
  ce qui est affiché (plus de défilement inutile)
- [x] Choix de la sortie audio (casque, haut-parleurs) en un clic (vue Sorties)
- [x] Vue d'ensemble : horloge numérique ou à aiguilles, anneau de batterie, débit réseau, météo (option)
- [x] Styles de mouvement tout faits (Ressort, Fluide, Vif, Élastique) ou réglage libre
- [x] Alertes façon Dynamic Island : chargeur branché/débranché, batterie faible (seuil réglable), Verr. Maj
- Masquer l'OSD natif de Windows : **non prévu** — on ne touche pas aux fonctions natives de Windows sans demande explicite
- Critère : changer le volume affiche l'île (en plus de l'OSD Windows, laissé intact).

### Phase 5 — Presse-papier + Étagère (2 jours) ✅
- [x] Historique presse-papier (local uniquement, en mémoire, désactivable, effaçable ; respecte les marqueurs « ne pas enregistrer » des gestionnaires de mots de passe)
- [x] Étagère : déposer des fichiers sur l'île, les ressortir par glisser (toujours en copie)
- Critère : copier 3 textes et les retrouver ; déposer un fichier et le ressortir.

### Phase 6 — Module Agents IA (2–3 jours) — le plus utile pour toi ✅
- [x] Mini-serveur HTTP sur `127.0.0.1` uniquement, jeton secret obligatoire
- [x] Bouton « Connecter Claude Code » qui ajoute nos hooks dans `~/.claude/settings.json`
      **avec sauvegarde préalable**, et bouton « Déconnecter » qui les retire proprement
- [x] Afficher : en cours / en attente de ton accord / terminé, par session
- [x] Ne jamais répondre à la place de l'agent (lecture seule)
- Critère : lancer une tâche Claude Code et la voir évoluer sur l'île.

### Phase 7 — Notifications (2 jours) ✅
- [x] Lecture des notifications Windows (`UserNotificationListener`) — **lecture seule** : l'île
  ne supprime ni ne modifie aucune notification et ne demande jamais l'accès (aucun réglage
  Windows n'est changé ; si Windows refuse l'accès, le module reste muet)
- [x] Affichage dans l'île : pastille quelques secondes pour une nouvelle notification, liste quand l'île est ouverte
- [x] Filtrage par application : aucune suivie par défaut, choix dans le menu de l'icône
  (Notifications › Applications suivies, alimenté par les applications vues)
- [x] Niveau de détail réglable dans le même menu : app + titre + début du texte (défaut),
  app + titre, ou nom de l'app seulement — le texte masqué ne quitte jamais Rust
- Note : sans identité de paquet (MSIX), l'événement « notification reçue » n'est pas disponible :
  l'île relit la liste toutes les 1,5 s. Fonctionne tel quel hors paquet (testé sur Windows 11 build 26300).
- Critère : l'aide s'affiche tant qu'aucune app n'est suivie ✅ ; arrivée d'une nouvelle notification
  d'une app suivie : à vérifier quand les notifications Windows sont actives pour la session.

### Phase 8 — Tes adaptations (en continu)
- [x] Raccourcis vers tes outils (VS Code, terminal, projets dans `school\VS_CODE`) : un clic sur un
  projet l'ouvre dans VS Code ; dossier racine réglable dans `config.json` (`moduleSettings.shortcuts.roots`)
- [x] Minuteurs (onglet Minuteurs) : minuteurs rapides 1/5/15/25 min ou durée au choix, cycle Pomodoro
  travail → pause enchaînée, +1 min, pause/reprise, chronomètre au dixième, carillon et alerte sur l'île fermée
- [x] Note rapide (onglet Note) : une zone de texte enregistrée toute seule, « Effacer » annulable, taille
  et police réglables
- [ ] Rappels à une heure précise (plus tard : demande la saisie d'une heure dans l'île)
- [x] Thème, couleurs, polices : 4 matières (dont verre simulé), 6 accents (dont couleur de la
  pochette), police Inter, icônes Lucide à la place des emojis, morphose de l'île par ressorts
  interruptibles, animations réduites (étape 1-2 de la refonte)
- [x] Fenêtre de réglages générique (schéma décrit en Rust, validé en Rust, appliqué en direct) :
  apparence, forme, mouvement, comportement ; recherche ; retour aux valeurs par défaut
- [x] Refonte, étape 3 : île ouverte en onglets comme Obsidian Island (Aperçu/Média, Système, Dépôt, Apps, Agents, cloche des notifications), réglables
- [x] Capsule flottante (quatre coins arrondis) ou encoche ; bouton Réglages dans l'île
- [x] Position : bord haut ou bas (au-dessus de la barre des tâches), décalage horizontal
- [x] Réorganiser : ordre des onglets réglable (nouveau type de réglage « liste ordonnée »)
- [x] Île au repos : choix des éléments de la pilule fermée (heure, musique, barres animées décoratives, notifications, volume, agents)
- [ ] Plus tard : vrai spectre audio pour les barres (capture du son de Windows, à valider avant)
- [ ] Plus tard : faire glisser l'île à la souris
- [x] Bords gauche et droit (pilule verticale qui s'ouvre vers l'intérieur)
- [x] Refonte, étape 4 : paroles synchronisées (LRCLIB, cache disque, décalage, 1 ou 3 lignes, texte seul en repli)
- [ ] Égaliseur sur le vrai niveau audio (capture du son de Windows, à valider avant)
- [x] Refonte, étapes 5-6 (partie 1) : gestes sur l'île fermée (clic, double-clic, clic du milieu,
  molette = volume), fermeture automatique désactivable, style au repos « trait fin »,
  réglages Musique (paroles) ; lien Genius quand aucune parole n'est trouvée
- [x] Refonte, étapes 5-6 (suite) : choix de l'écran dans les réglages (synchronisé avec le menu
  de l'icône), section Notifications (niveau de détail) ; les modules peuvent réagir à leurs réglages
- [x] Apps épinglées à la place des dossiers de projets : grille, suggestions, ajout, dépôt de fichier,
  rangement à la souris ou au clavier, retours visuels au lancement
- [x] Option « Utiliser les vraies icônes » (désactivée par défaut) : icône Windows des programmes épinglés
- [ ] Réglages restants dans la fenêtre : applis suivies (notifications)
- [x] Indicateurs caméra/micro (pastilles verte et orange sur l'île fermée)
- [x] Liens épinglés (sites) dans Apps
- [x] Option « Masquer l'île des captures d'écran » (désactivée par défaut)
- [ ] Idées : état des builds ; raccourci clavier global pour ouvrir/fermer l'île (plus tard)
- [x] v1 : fonds animés WebGL et éditeur de shader, compagnon animé, onglet Assistants (tiroirs),
  widget scriptable (JavaScript isolé dans un Web Worker, lecture seule)
- [ ] Après la v1 : connecteurs d'agents supplémentaires (ils modifient la configuration d'autres
  logiciels : à valider avant)

### Phase 9 — Qualité et livraison (2 jours)
- [ ] Tests : unitaires Rust par module, tests des services TS (objectif 80 %)
- [ ] Revue sécurité (serveur local, fichiers de config modifiés)
- [x] Installeur Tauri (NSIS) · [ ] paquet MSIX local si besoin des notifications
- Critère : installation propre, démarrage auto, désinstallation qui retire les hooks.

## Améliorations par rapport à l'original (repérées à l'analyse)

| Original | ipsodynamic |
|---|---|
| Partage Wi-Fi en HTTP non chiffré | Pas de partage réseau au départ ; plus tard seulement chiffré |
| Jeton écrit en clair dans les commandes de hooks des autres agents | Jeton lu depuis un fichier, jamais dans la ligne de commande |
| Géolocalisation par IP (geojs.io) automatique | Ville réglée à la main, aucun appel par défaut |
| Noms de sites envoyés à Google pour les icônes | Icônes locales |
| Tout activé d'office | Chaque module désactivé tant que tu ne l'actives pas |

## Ordre conseillé
0 → 1 → 2 → 6 (agents, le gain le plus rapide pour toi) → 3 → 4 → 5 → 7 → 8 → 9
