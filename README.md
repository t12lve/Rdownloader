# RDownloader

**Alternative native en [Blood](https://github.com/anomalyco/blood) à JDownloader — sans JVM, compilée en binaire natif ultra-léger (2,3 Mo), rapide et open source.**

- **Page GitHub Pages** : https://t12lve.github.io/Rdownloader/
- **Application Web interactive** : https://t12lve.github.io/Rdownloader/app/
- **Releases & Binaires natifs** : https://github.com/t12lve/Rdownloader/releases

---

## Fonctionnalités principales

- **Binaire natif Blood (`native/`)** : compilé directement en code machine via LLVM/Clang sans JVM ni garbage collector, avec vérification de propriété à la compilation et tests isolés (`MemFs`, `http.Client.Stub`, property-based testing).
- **Moteur multi-segments (HTTP Range)** : téléchargements parallèles dans un `scope` de concurrence structurée Blood (`fork` / `join`), bascule automatique sur miroir de secours et empreintes **SHA-256 + BLAKE3**.
- **Collecteur de liens intelligent (LinkGrabber)** : extraction depuis du texte brut/HTML, suppression des paramètres de pistage (`utm_*`, `fbclid`, `gclid`…), déduplication exacte, fusion automatique des miroirs et regroupement des archives multi-parties (`.part1.rar`, `.7z.001`).
- **Compatibilité conteneurs JDownloader** : import/export `.dlc`, `.crawljob`, `.meta4`, `.metalink`, `.ccf`, `.rsdf`, `.jdc`.
- **Règles Packagizer** : routage automatique vers des sous-dossiers, priorités, extraction auto, vérification SHA-256 et filtrage des fichiers indésirables (`.nfo`, pubs).
- **Catalogue de 149 hébergeurs** : 1Fichier, Rapidgator, MEGA, Gofile, Pixeldrain, HuggingFace Hub, GitHub Releases, Real-Debrid, AllDebrid, etc., + import dynamique de domaines.
- **Serveur MCP intégré (JSON-RPC 2.0)** : pilotez RDownloader en `stdio` (`rdownloader --mcp`) depuis Claude Desktop, Cursor ou VS Code (7 outils + 2 ressources).
- **Benchmark stockage & profils** : mesure séquentielle + 4K aléatoire (`pwrite`) pour calibrer les profils *Discret*, *Moyen* ou *Max*.
- **Logs de volume & Wrapped annuel** : journalisation JSONL locale et bilan annuel par mois de pic.
- **20 langues avec support RTL** : français, anglais, arabe (RTL), ourdou (RTL), japonais, coréen, etc.

---

## Compilation & exécution native en Blood (`native/`)

### 1. Installer Blood (`v0.0.19`)

```bash
curl -fsSLO https://raw.githubusercontent.com/anomalyco/blood/HEAD/tools/install/install.sh
sh install.sh --version 0.0.19
export PATH="$HOME/.blood/bin:$PATH"
```

*(Sous Linux Ubuntu/Debian : `sudo apt-get install -y clang lld`)*

### 2. Vérifier, tester et compiler le binaire natif

```bash
cd native
blood pkg fetch
blood check
blood lint *.blood
blood test
blood build -o rdownloader
```

### 3. Exemples d'utilisation CLI & MCP

```bash
# Version native
./rdownloader --version

# Analyser des liens en vrac (ou exporter en --json / --crawljob / --meta4)
./rdownloader analyze "https://1fichier.com/?a=1&filename=Pack.part1.rar&utm_source=forum" "https://gofile.io/d/1/Pack.part1.rar"

# Télécharger avec bascule miroir et vérification SHA-256 + BLAKE3
./rdownloader download --out ubuntu.iso --chunks 8 https://mirror1.example/ubuntu.iso https://mirror2.example/ubuntu.iso

# Ouvrir un conteneur JDownloader (.dlc, .crawljob, .meta4, ...)
./rdownloader open liste.crawljob

# Rechercher dans les 149 hébergeurs / lister les 20 langues / lancer un benchmark
./rdownloader hosters 1fichier
./rdownloader languages
./rdownloader benchmark /tmp

# Démarrer le serveur MCP JSON-RPC 2.0 (stdio)
./rdownloader --mcp
```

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
├── native/                    # Application native Blood (package.blood, HTTP Range, MCP stdio, 149 hosters, tests)
├── src/                       # Application Web interactive React + TypeScript + Tailwind CSS
├── docs/                      # Landing page statique GitHub Pages
├── installer/                 # Kit d'installation Windows (NSIS .nsi, PowerShell, .ico)
└── .github/workflows/         # CI fiable (Node 24, Blood natif), déploiement Pages et Releases
```

## Licence

Double licence **MIT OR Apache-2.0**. Voir [LICENSE](LICENSE).
