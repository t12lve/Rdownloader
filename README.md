# BloodDownloader

**Gestionnaire de téléchargements natif** (binaire natif **[Blood](https://github.com/anomalyco/blood)** sous Linux + binaires natifs & installeurs compilés pour **Windows `.exe`**, **Linux `.deb` / `.tar.gz`** et **macOS `.dmg` Apple Silicon & Intel**), interface Dracula cramoisi embarquée et serveur MCP JSON-RPC 2.0 intégré.

- **Site & téléchargements** : https://t12lve.github.io/Rdownloader/
- **Démo web interactive** : https://t12lve.github.io/Rdownloader/app/
- **Releases & installeurs compilés** : https://github.com/t12lve/Rdownloader/releases/latest

---

## Installeurs natifs par système

| Système | Installeur principal | Alternative |
| :--- | :--- | :--- |
| **Windows (x64)** | `BloodDownloader-Setup-x64.exe` (NSIS : `BloodDownloader.exe` GUI + `blooddownloader-cli.exe` + désinstalleur Windows) | `BloodDownloader-windows-x64-portable.zip` |
| **Linux (x64)** | `BloodDownloader-linux-x64.deb` (Debian/Ubuntu : `/usr/bin/blooddownloader` natif Blood + `/usr/bin/blooddownloader-app` + lanceur Bureau) | `BloodDownloader-linux-x64.tar.gz` (`./install.sh`) |
| **macOS (Apple Silicon & Intel)** | `BloodDownloader-macos-arm64.dmg` (`BloodDownloader.app` + icône `.icns`) | `BloodDownloader-macos-x64.dmg` |

---

## Compilation & packaging en local

### Tous les OS en une commande (Windows `.exe`, Linux `.deb`/`.tar.gz`, macOS `.dmg`)

```bash
npm install
npm run sync
npm run lint
npm test
bash scripts/build-installers.sh 2.2.0
```

### Binaire natif Blood (`native/`)

```bash
cd native
blood check
blood lint analytics.blood benchmark.blood blooddownloader_tests.blood containers.blood downloader.blood hosters.blood i18n.blood main.blood mcp.blood packagizer.blood smart_parser.blood util.blood
blood test
blood build -o blooddownloader
```

### Moteur Desktop natif multi-OS (`desktop/`)

```bash
cd desktop
go test -v ./...
```

---

## Licence

Dual-licensed **MIT** OR **Apache-2.0**.
