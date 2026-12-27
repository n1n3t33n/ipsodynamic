# Parité fonctionnelle avec l'île de référence

Inventaire, rédigé avec nos propres mots, des options observées dans les captures de l'application
de référence (dossier d'exemple local, supprimé ensuite). Aucun texte, code, image ni nom de cette
application n'est repris : seulement ce qu'elle permet de faire. ✅ fait · 🟡 partiel · ⬜ à faire ·
🔒 demande un accord (touche à Windows, au réseau ou au clavier global).

## Position et ancrage
- ✅ Bord haut ou bas · ✅ bords gauche et droite (pilule verticale qui s'ouvre vers l'intérieur)
- ✅ Style au repos : capsule flottante, encoche collée au bord, fine ligne
- ✅ Compagnon animé (trois personnages originaux) qui réagit à la musique, aux minuteurs, à la batterie
  faible, à l’heure et au survol
- ✅ Largeur et épaisseur de la pilule · ✅ chaque onglet prend la taille de son contenu (toujours)
- ✅ Éléments de la pilule fermée : heure, musique, barres animées, minuteur, points caméra/micro
  · ✅ compagnon
- ✅ Décalage depuis le bord et décalage horizontal · ✅ recentrer (bouton de remise à zéro du curseur)

## Écrans
- ✅ Masquer pendant les applications plein écran
- ✅ Suivre le curseur d'un écran à l'autre
- ⬜ Agrandir automatiquement sur les écrans à forte mise à l'échelle (> 150 %)
- ✅ Masquer l'île des captures et enregistrements d'écran
- 🟡 Liste des écrans détectés (définition, mise à l'échelle) avec bouton « actualiser »

## Interactions
- ✅ Ouvrir au survol · ✅ refermer quand le curseur s'en va
- ✅ Molette / balayage à deux doigts pour changer d'onglet
- ✅ Clic simple lecture/pause, double-clic pour ouvrir
- ✅ Ne pas déranger (dans l'île : plus d'alertes ni de bandeaux)
- ✅ Contrôles rapides sur la pilule fermée (molette = volume, clic milieu)
- ✅ Alertes matérielles (volume, luminosité, Verr. Maj, chargeur, notifications) : interrupteur
  général
- 🔒 Cacher la fenêtre de volume/luminosité de Windows
- ✅ Styles de mouvement · ✅ vitesse des animations (0,5× à 2×)
- ✅ Balayage horizontal : changer d'onglet ou faire disparaître la pilule
- ✅ Lancer au démarrage de Windows et masquer en plein écran, dans les réglages comme dans le menu
- ✅ Aide-mémoire des raccourcis et gestes (Réglages › À propos) · ✅ Échap pour refermer · ✅ Ctrl+V pour déposer sur
  l'étagère · ✅ clic droit sur la pilule : lecture, muet, ne pas déranger · 🔒 raccourcis globaux

## Apparence
- ✅ Thèmes : graphite (sombre), porcelaine (clair), encre (noir OLED), verre, néon, soie
- ✅ Polices au choix : Inter, système, Space Grotesk, Rajdhani, Orbitron, Audiowide, Space Mono,
  matrice de points, afficheur 7 segments, rétro
- ✅ Fonds animés (shaders WebGL : aurore, plasma, vagues, nébuleuse) avec intensité réglable et éditeur
  personnalisé vérifié en direct
- ✅ Couleur d'accent, y compris d'après la pochette
- ✅ Style de la barre de progression : lueur, vague, barres d'égaliseur, segments
- ✅ Lueur de la pochette · ✅ force de la lueur et richesse des couleurs (Musique) · ✅ économie GPU au repos
  · ✅ contraste élevé
- ✅ Paroles synchronisées automatiques

## Widgets et applications
- ✅ Météo (vue d'ensemble) · ✅ météo aussi dans la pilule fermée
- ⬜ Nom et force du Wi-Fi (option, Windows peut demander l'accès à la position)
- ✅ Applications épinglées · ✅ ajout par nom + lien, propositions toutes prêtes
- ✅ Petit widget scriptable (JavaScript isolé dans un Web Worker, lecture seule, sans réseau)

## Assistants IA et hooks
- ✅ Assistants web : proposés dans les applis épinglées (HTTPS, ouverts dans le navigateur) · ✅ onglet
  dédié qui les ouvre en tiroir à côté de l'île (liste modifiable, HTTPS seulement, sans accès à l'île)
- ✅ Suivi des agents de code · ✅ alerte quand un agent a fini · ⬜ connecteurs supplémentaires
  · ✅ notification de test (Réglages › À propos)

## Presse-papier
- ✅ Historique activable · ✅ bouton « tout effacer » dans les réglages (À propos)

## À propos
- ✅ Surcouche de diagnostic (Ctrl+Maj+D sur l'île : images/s, mémoire, mise à l'échelle, IPC)
- ✅ Visite guidée des fonctions (Réglages › À propos, sept étapes)
- ✅ Récapitulatif : raccourcis actifs, ne pas déranger, alertes, version

## Fonctions vues dans l'île elle-même
- 🔒 Miroir (webcam) · 🔒 échange de fichiers avec le téléphone par QR code (serveur local)
- 🔒 Spectre audio réel
