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
- Décalage vertical : `topOffset` dans `config.json` (dossier `%APPDATA%\dev.ipsodynamic.app`).
- ⚠️ « Démarrer avec Windows » en mode `tauri dev` enregistre l'exécutable de développement : à n'activer qu'avec la version installée.

## Architecture

```
src-tauri/src/
  core/        config, géométrie, fenêtre de l'île, contrat de module, état partagé
  modules/     une fonctionnalité = un dossier + une ligne dans all()
  commands/    pont Tauri : valide les entrées de l'interface et délègue
src/
  core/        types, géométrie pure, client IPC typé
  shell/       l'île : useIsland (contrôleur) + Island (affichage seul)
```

Règles : chaque module est désactivé par défaut (`config.json` dans le dossier de config de
l'appli) ; aucune logique métier dans les composants React.
