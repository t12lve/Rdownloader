# BloodDownloader

**Gestionnaire de téléchargements natif écrit en [Blood](https://github.com/anomalyco/blood)** (binaire natif de 2,3 Mo, sans JVM, sans publicité), accompagné d’une interface web interactive au thème Dracula cramoisi et d’un serveur MCP intégré.

- **Site & téléchargements** : https://t12lve.github.io/Rdownloader/
- **Démo web interactive** : https://t12lve.github.io/Rdownloader/app/
- **Releases binaires** : https://github.com/t12lve/Rdownloader/releases/latest

---

## Fonctionnalités clés

- **Binaire natif en Blood (`native/`)** : démarrage instantané, 0 Mo de JVM, gestion explicite des effets système (`Net`, `Fs`, `Tasks`, `Clock`).
- **Collecteur de liens intelligent** : nettoyage des traqueurs (`utm_*`, `fbclid`, `gclid`), déduplication exacte, regroupement des archives multi-parties (`.part1.rar`, `.7z.001`) et fusion automatique des miroirs de secours.
- **149 hébergeurs intégrés** : 1Fichier, Gofile, MEGA, Pixeldrain, Real-Debrid, HuggingFace Hub, GitHub Releases, Archive.org, etc.
- **Téléchargements multi-segments HTTP Range** : vérification SHA-256 + BLAKE3 et bascule automatique sur miroir en cas d’erreur ou de quota.
- **Règles Packagizer & conteneurs JDownloader** : import/export `.dlc`, `.crawljob`, `.meta4`, `.metalink`, `.ccf`, `.rsdf` et `.jdc`.
- **Serveur MCP JSON-RPC 2.0 (`blooddownloader --mcp`)** : 7 outils stdio + 2 ressources pour piloter la file depuis Claude Desktop, Cursor ou VS Code.
- **20 langues mondiales** dont le support RTL complet (arabe, ourdou).

---

## Compilation & tests en local

### Binaire natif Blood (`native/`)

```bash
cd native
blood check
blood lint analytics.blood benchmark.blood blooddownloader_tests.blood containers.blood downloader.blood hosters.blood i18n.blood main.blood mcp.blood packagizer.blood smart_parser.blood util.blood
blood test
blood build -o blooddownloader
./blooddownloader --version
```

### Interface web & génération des assets (`docs/`, `installer/`, `.github/workflows/`)

```bash
npm install
npm run sync
npm run lint
npm test
npm run build
```

---

## Licence

Dual-licensed **MIT** OR **Apache-2.0**.
