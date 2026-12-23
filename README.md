# RDownloader

**Alternative native Rust à JDownloader — sans JVM, rapide, légère et multiplateforme (Windows, Linux, macOS).**

- **Page GitHub Pages** : https://t12lve.github.io/Rdownloader/
- **Application Web interactive** : https://t12lve.github.io/Rdownloader/app/
- **Releases & Installeurs** : https://github.com/t12lve/Rdownloader/releases

---

## Fonctionnalités principales

- **Moteur multi-segments (HTTP Range)** : téléchargements parallèles par segments, contrôle de bande passante global, priorités et bascule automatique sur miroir de secours en cas d’erreur.
- **Collecteur de liens intelligent (LinkGrabber)** : extraction depuis du texte brut/HTML, suppression des paramètres de pistage (`utm_*`, `fbclid`, `gclid`...), déduplication exacte, fusion automatique des miroirs et regroupement des archives multi-parties (`.part1.rar`, `.7z.001`).
- **Compatibilité conteneurs JDownloader** : import/export `.dlc`, `.crawljob`, `.meta4`, `.metalink`, `.ccf`, `.rsdf`, `.jdc` + génération d’associations OS (Windows `.reg`, Linux `.desktop`/MIME, macOS `Info.plist`).
- **Règles Packagizer** : routage automatique vers des sous-dossiers, priorités, extraction auto, vérification SHA-256 et filtrage des fichiers indésirables.
- **Catalogue de 149 hébergeurs** : 1Fichier, Rapidgator, MEGA, Gofile, Pixeldrain, Hugging Face, GitHub Releases, Real-Debrid, AllDebrid, etc., + import dynamique de domaines ou plugins `.java`.
- **Serveur MCP intégré (JSON-RPC 2.0)** : pilotez RDownloader en `stdio` (`rdownloader --mcp`) depuis Claude Desktop, Cursor ou VS Code.
- **Benchmark matériel & profils** : mesure disque/SSD et réseau pour calibrer les profils *Discret*, *Moyen* ou *Max*.
- **Logs de volume & Wrapped annuel** : statistiques mensuelles et génération d’images PNG haute résolution prêtes à partager.
- **Anti-veille natif & 20 langues** : maintien éveillé système (Win32 `SetThreadExecutionState`, macOS `caffeinate`, Linux `systemd-inhibit`, Browser Wake Lock) et support RTL complet (arabe, ourdou).

---

## Installation (Windows x64)

1. Téléchargez la dernière release depuis [GitHub Releases](https://github.com/t12lve/Rdownloader/releases/latest) (`RDownloader-Setup-x64.exe` ou `RDownloader-Setup-Windows.zip`) ou depuis la [page GitHub Pages](https://t12lve.github.io/Rdownloader/).
2. Lancez l’installeur NSIS (`RDownloader-Setup-x64.exe`) ou double-cliquez sur `RDownloader-Setup.cmd` (installation dans `C:\Program Files\RDownloader` avec icône multi-résolution, raccourcis Bureau/Menu Démarrer, associations `.dlc/.crawljob/.meta4` et désinstalleur classique dans *Paramètres > Applications*).

## Compilation native Rust (`native/`)

```bash
# Tests unitaires Rust
cargo test

# Compilation release (plateforme courante)
cargo build --release

# Windows x64 + Installeur NSIS
.\installer\build-installer.ps1
```

### Cibles multiplateformes

- **Windows x64** : `cargo build --release --target x86_64-pc-windows-msvc`
- **Linux x64** : `cargo build --release --target x86_64-unknown-linux-gnu`
- **macOS Apple Silicon** : `cargo build --release --target aarch64-apple-darwin`

---

## Développement Application Web (React + Vite + Tailwind CSS)

```bash
npm install
npm run dev      # Serveur de développement (port 3000)
npm run lint     # Vérification TypeScript (tsc --noEmit)
npm test         # Suite de tests unitaires (node:test)
npm run build    # Build de production dans dist/
```

## Architecture du dépôt

```text
├── Cargo.toml                 # Workspace Cargo racine
├── native/                    # Application native Rust (eframe/egui, tokio, reqwest, MCP stdio)
├── src/                       # Application Web interactive React + TypeScript + Tailwind CSS
├── docs/                      # Landing page statique GitHub Pages (Desktop.fm)
├── installer/                 # Kit d'installation Windows (NSIS .nsi, PowerShell, .ico)
└── .github/workflows/         # CI, déploiement GitHub Pages et releases multiplateformes
```

## Licence

Double licence **MIT OR Apache-2.0**. Voir [LICENSE](LICENSE).
