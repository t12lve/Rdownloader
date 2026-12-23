import type { DownloadPackage, OsPlatform, Priority } from './types';

export type JdContainerFormat =
  | 'dlc'
  | 'ccf'
  | 'rsdf'
  | 'crawljob'
  | 'jdc'
  | 'metalink'
  | 'meta4'
  | 'txt';

export interface JdFileAssociationSpec {
  ext: string;
  format: JdContainerFormat;
  label: string;
  mimeType: string;
  description: string;
}

export const JD_FILE_ASSOCIATIONS: JdFileAssociationSpec[] = [
  {
    ext: '.dlc',
    format: 'dlc',
    label: 'DLC Container',
    mimeType: 'application/x-jdownloader-dlc',
    description: 'Conteneur standard JDownloader (Download Link Container)',
  },
  {
    ext: '.crawljob',
    format: 'crawljob',
    label: 'JD CrawlJob',
    mimeType: 'application/x-jdownloader-crawljob',
    description: 'Fichier FolderWatch JDownloader (paquet, dossier, extraction, priorité)',
  },
  {
    ext: '.ccf',
    format: 'ccf',
    label: 'CCF Container',
    mimeType: 'application/x-cryptload-ccf',
    description: 'Conteneur CryptLoad compatible JDownloader',
  },
  {
    ext: '.rsdf',
    format: 'rsdf',
    label: 'RSDF Container',
    mimeType: 'application/x-rsdf',
    description: 'Conteneur RapidShare Download File hérité de JDownloader',
  },
  {
    ext: '.jdc',
    format: 'jdc',
    label: 'JDC Archive',
    mimeType: 'application/x-jdownloader-jdc',
    description: 'Conteneur de liens natif JDownloader',
  },
  {
    ext: '.metalink',
    format: 'metalink',
    label: 'Metalink v3',
    mimeType: 'application/metalink+xml',
    description: 'Descripteur XML multi-miroirs avec empreintes SHA-256',
  },
  {
    ext: '.meta4',
    format: 'meta4',
    label: 'Metalink v4 (RFC 5854)',
    mimeType: 'application/metalink4+xml',
    description: 'Standard IETF Metalink v4 pris en charge par JDownloader',
  },
];

export const ACCEPTED_CONTAINER_EXTENSIONS = [
  ...JD_FILE_ASSOCIATIONS.map((a) => a.ext),
  '.txt',
  '.urls',
].join(',');

export interface ParsedJdContainer {
  format: JdContainerFormat;
  sourceFilename: string;
  extractedUrls: string[];
  packageName?: string;
  downloadFolder?: string;
  priority?: Priority;
  autoStart?: boolean;
  autoExtract?: boolean;
  notes: string[];
}

function decodeBase64Safe(raw: string): string | null {
  const cleaned = raw.replace(/\s+/g, '');
  if (cleaned.length < 8 || !/^[A-Za-z0-9+/=_-]+$/.test(cleaned)) {
    return null;
  }
  try {
    const normalized = cleaned.replace(/-/g, '+').replace(/_/g, '/');
    if (typeof atob === 'function') {
      return atob(normalized);
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(normalized, 'base64').toString('utf8');
    }
    return null;
  } catch {
    return null;
  }
}

function encodeBase64Safe(raw: string): string {
  if (typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(raw);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin);
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(raw, 'utf8').toString('base64');
  }
  return raw;
}

function extractUrlsFromText(text: string): string[] {
  const regex = /(?:https?|ftp):\/\/[^\s<>"'`)\]}]+/gi;
  const matches = text.match(regex) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of matches) {
    const cleaned = m.replace(/[.,;:!?]+$/, '');
    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
    }
  }
  return out;
}

export function detectContainerFormat(filename: string, rawContent: string): JdContainerFormat {
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith('.crawljob')) return 'crawljob';
  if (lower.endsWith('.meta4')) return 'meta4';
  if (lower.endsWith('.metalink')) return 'metalink';
  if (lower.endsWith('.dlc')) return 'dlc';
  if (lower.endsWith('.ccf')) return 'ccf';
  if (lower.endsWith('.rsdf')) return 'rsdf';
  if (lower.endsWith('.jdc')) return 'jdc';

  const trimmed = rawContent.trim();
  if (trimmed.includes('<metalink') && trimmed.includes('urn:ietf:params:xml:ns:metalink')) {
    return 'meta4';
  }
  if (trimmed.includes('<metalink')) return 'metalink';
  if (/^\s*text\s*=/m.test(trimmed) && /^\s*(packageName|downloadFolder|autoStart)\s*=/m.test(trimmed)) {
    return 'crawljob';
  }
  if (trimmed.includes('<dlc>') || trimmed.includes('<content>')) return 'dlc';
  return 'txt';
}

function parseCrawljob(filename: string, rawContent: string): ParsedJdContainer {
  const urls: string[] = [];
  let packageName: string | undefined;
  let downloadFolder: string | undefined;
  let priority: Priority | undefined;
  let autoStart: boolean | undefined;
  let autoExtract: boolean | undefined;

  const lines = rawContent.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) {
      urls.push(...extractUrlsFromText(line));
      continue;
    }
    const key = line.slice(0, eqIdx).trim().toLowerCase();
    const val = line.slice(eqIdx + 1).trim();

    if (key === 'text') {
      urls.push(...extractUrlsFromText(val.replace(/\\n/g, '\n')));
    } else if (key === 'packagename' && val) {
      packageName = val;
    } else if (key === 'downloadfolder' && val) {
      downloadFolder = val;
    } else if (key === 'priority') {
      const p = val.toUpperCase();
      if (p === 'HIGH' || p === 'HIGHEST') priority = 'high';
      else if (p === 'LOW' || p === 'LOWER' || p === 'LOWEST') priority = 'low';
      else priority = 'normal';
    } else if (key === 'autostart' || key === 'forcedstart') {
      autoStart = val.toLowerCase() === 'true' || val === '1';
    } else if (key === 'extractafterdownload') {
      autoExtract = val.toLowerCase() === 'true' || val === '1';
    }
  }

  const deduped = Array.from(new Set(urls));
  const notes: string[] = ['Format JDownloader FolderWatch (.crawljob) reconnu'];
  if (packageName) notes.push(`Paquet : ${packageName}`);
  if (downloadFolder) notes.push(`Dossier : ${downloadFolder}`);
  if (autoExtract) notes.push('Extraction auto demandée');

  return {
    format: 'crawljob',
    sourceFilename: filename,
    extractedUrls: deduped,
    packageName,
    downloadFolder,
    priority,
    autoStart,
    autoExtract,
    notes,
  };
}

function parseMetalink(
  filename: string,
  rawContent: string,
  format: 'metalink' | 'meta4'
): ParsedJdContainer {
  const urlMatches: string[] = [];
  const tagRegex = /<url\b[^>]*>([\s\S]*?)<\/url>/gi;
  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(rawContent)) !== null) {
    const candidate = match[1].trim();
    if (/^(?:https?|ftp):\/\//i.test(candidate)) {
      urlMatches.push(candidate);
    }
  }

  const fileMatch = /<file\b[^>]*name=["']([^"']+)["']/i.exec(rawContent);
  const deduped = Array.from(new Set(urlMatches.length > 0 ? urlMatches : extractUrlsFromText(rawContent)));
  const notes = [
    format === 'meta4' ? 'Descripteur Metalink v4 (RFC 5854) analysé' : 'Descripteur Metalink v3 analysé',
  ];
  if (fileMatch?.[1]) {
    notes.push(`Fichier principal : ${fileMatch[1]}`);
  }

  return {
    format,
    sourceFilename: filename,
    extractedUrls: deduped,
    packageName: fileMatch?.[1]?.replace(/\.[^.]+$/, ''),
    notes,
  };
}

function parseEncodedContainer(
  filename: string,
  rawContent: string,
  format: 'dlc' | 'ccf' | 'rsdf' | 'jdc'
): ParsedJdContainer {
  const notes: string[] = [`Conteneur JDownloader (.${format}) détecté`];
  let packageName: string | undefined;

  // 1. Direct URLs present in plaintext / JSON / XML wrapper
  let urls = extractUrlsFromText(rawContent);

  // 2. XML DLC / CCF tags (<url>, <file>, <package name="...">)
  if (urls.length === 0) {
    const pkgMatch = /<package\b[^>]*name=["']([^"']+)["']/i.exec(rawContent);
    if (pkgMatch?.[1]) {
      packageName = decodeBase64Safe(pkgMatch[1]) ?? pkgMatch[1];
    }

    const encodedTagRegex = /<(?:url|content|file)\b[^>]*>([^<]+)<\/(?:url|content|file)>/gi;
    let m: RegExpExecArray | null;
    while ((m = encodedTagRegex.exec(rawContent)) !== null) {
      const inner = m[1].trim();
      const decoded = decodeBase64Safe(inner);
      if (decoded) {
        try {
          const parsed = JSON.parse(decoded) as {
            packageName?: string;
            urls?: string[];
            links?: string[];
          };
          if (parsed.packageName && !packageName) packageName = parsed.packageName;
          if (Array.isArray(parsed.urls)) urls.push(...parsed.urls);
          if (Array.isArray(parsed.links)) urls.push(...parsed.links);
        } catch {
          urls.push(...extractUrlsFromText(decoded));
        }
      } else {
        urls.push(...extractUrlsFromText(inner));
      }
    }
  }

  // 3. Whole-file Base64 (BloodDownloader / JDownloader unencrypted DLC/RSDF/JDC)
  if (urls.length === 0) {
    const decoded = decodeBase64Safe(rawContent);
    if (decoded) {
      // Check if JSON inside Base64
      try {
        const parsed = JSON.parse(decoded) as {
          packageName?: string;
          urls?: string[];
          links?: string[];
        };
        if (parsed.packageName) packageName = parsed.packageName;
        if (Array.isArray(parsed.urls)) urls.push(...parsed.urls);
        if (Array.isArray(parsed.links)) urls.push(...parsed.links);
      } catch {
        urls.push(...extractUrlsFromText(decoded));
      }
      if (urls.length > 0) {
        notes.push('Charge Base64 décodée localement');
      }
    }
  }

  // 4. Encrypted binary DLC/CCF/RSDF fallback diagnostic
  if (urls.length === 0) {
    notes.push(
      'Conteneur chiffré détecté : utilisez le binaire Rust natif (blooddownloader --open-container) ou déchiffrez la clé DLC locale.'
    );
  }

  return {
    format,
    sourceFilename: filename,
    extractedUrls: Array.from(new Set(urls)),
    packageName,
    notes,
  };
}

export function parseJDownloaderContainer(
  filename: string,
  rawContent: string
): ParsedJdContainer {
  const format = detectContainerFormat(filename, rawContent);
  if (format === 'crawljob') return parseCrawljob(filename, rawContent);
  if (format === 'metalink' || format === 'meta4') {
    return parseMetalink(filename, rawContent, format);
  }
  if (format === 'dlc' || format === 'ccf' || format === 'rsdf' || format === 'jdc') {
    return parseEncodedContainer(filename, rawContent, format);
  }
  return {
    format: 'txt',
    sourceFilename: filename,
    extractedUrls: extractUrlsFromText(rawContent),
    notes: ['Liste de liens texte importée'],
  };
}

export function exportPackagesToCrawljob(packages: DownloadPackage[]): string {
  return packages
    .map((pkg) => {
      const urls = pkg.items
        .flatMap((it) => it.mirrors.map((m) => m.url))
        .join('\\n');
      const jdPriority =
        pkg.priority === 'high' ? 'HIGH' : pkg.priority === 'low' ? 'LOW' : 'DEFAULT';
      return [
        `# BloodDownloader Export -> JDownloader .crawljob`,
        `text=${urls}`,
        `packageName=${pkg.name}`,
        `downloadFolder=${pkg.destinationDir}`,
        `priority=${jdPriority}`,
        `extractAfterDownload=${pkg.autoExtract ? 'TRUE' : 'FALSE'}`,
        `autoStart=TRUE`,
        `enabled=TRUE`,
      ].join('\n');
    })
    .join('\n\n');
}

export function exportPackagesToMeta4(packages: DownloadPackage[]): string {
  const filesXml = packages
    .flatMap((pkg) =>
      pkg.items.map((item) => {
        const urlsXml = item.mirrors
          .map(
            (m, idx) =>
              `    <url priority="${idx + 1}">${m.url.replace(/&/g, '&amp;')}</url>`
          )
          .join('\n');
        const hashXml = item.sha256
          ? `\n    <hash type="sha-256">${item.sha256}</hash>`
          : '';
        return `  <file name="${item.filename.replace(/"/g, '&quot;')}">
    <size>${item.sizeBytes}</size>${hashXml}
${urlsXml}
  </file>`;
      })
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<metalink xmlns="urn:ietf:params:xml:ns:metalink">
  <generator>BloodDownloader/1.0</generator>
${filesXml}
</metalink>
`;
}

export function exportPackagesToDlc(packages: DownloadPackage[]): string {
  const payload = {
    generator: 'BloodDownloader',
    version: '1.0',
    packageName: packages[0]?.name ?? 'BloodDownloader Export',
    urls: packages.flatMap((pkg) => pkg.items.flatMap((it) => it.mirrors.map((m) => m.url))),
  };
  const encoded = encodeBase64Safe(JSON.stringify(payload, null, 2));
  return `<dlc>\n  <header><generator>BloodDownloader</generator></header>\n  <content>${encoded}</content>\n</dlc>\n`;
}

export interface OsAssociationArtifact {
  filename: string;
  mimeType: string;
  summary: string;
  content: string;
}

export function generateOsAssociationFile(
  platform: OsPlatform,
  enabledExtensions: string[]
): OsAssociationArtifact {
  const specs = JD_FILE_ASSOCIATIONS.filter((a) => enabledExtensions.includes(a.ext));
  const activeSpecs = specs.length > 0 ? specs : JD_FILE_ASSOCIATIONS;

  if (platform === 'windows') {
    const extBlocks = activeSpecs
      .map(
        (s) => `[HKEY_CURRENT_USER\\Software\\Classes\\${s.ext}]
@="BloodDownloader.Container"
"Content Type"="${s.mimeType}"`
      )
      .join('\n\n');

    return {
      filename: 'blooddownloader-windows-associations.reg',
      mimeType: 'text/plain;charset=utf-8',
      summary: `Registre Windows HKCU associant ${activeSpecs.map((s) => s.ext).join(', ')} à blooddownloader.exe`,
      content: `Windows Registry Editor Version 5.00

; Association des conteneurs JDownloader avec BloodDownloader (Windows)
[HKEY_CURRENT_USER\\Software\\Classes\\BloodDownloader.Container]
@="Conteneur de téléchargements BloodDownloader / JDownloader"

[HKEY_CURRENT_USER\\Software\\Classes\\BloodDownloader.Container\\DefaultIcon]
@="C:\\\\Program Files\\\\BloodDownloader\\\\blooddownloader.exe,0"

[HKEY_CURRENT_USER\\Software\\Classes\\BloodDownloader.Container\\shell\\open\\command]
@="\\"C:\\\\Program Files\\\\BloodDownloader\\\\blooddownloader.exe\\" --open-container \\"%1\\""

${extBlocks}
`,
    };
  }

  if (platform === 'macos') {
    const docTypes = activeSpecs
      .map(
        (s) => `    <dict>
      <key>CFBundleTypeName</key>
      <string>${s.label}</string>
      <key>CFBundleTypeRole</key>
      <string>Viewer</string>
      <key>LSHandlerRank</key>
      <string>Owner</string>
      <key>CFBundleTypeExtensions</key>
      <array>
        <string>${s.ext.replace(/^\./, '')}</string>
      </array>
      <key>CFBundleTypeMIMETypes</key>
      <array>
        <string>${s.mimeType}</string>
      </array>
    </dict>`
      )
      .join('\n');

    return {
      filename: 'BloodDownloader-Info.plist.xml',
      mimeType: 'application/xml;charset=utf-8',
      summary: `Déclaration macOS CFBundleDocumentTypes pour ${activeSpecs.map((s) => s.ext).join(', ')}`,
      content: `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleIdentifier</key>
  <string>org.blooddownloader.desktop</string>
  <key>CFBundleDocumentTypes</key>
  <array>
${docTypes}
  </array>
</dict>
</plist>
`,
    };
  }

  // Linux freedesktop.org MIME + .desktop installer script
  const mimeXml = activeSpecs
    .map(
      (s) => `  <mime-type type="${s.mimeType}">
    <comment>${s.label} (BloodDownloader / JDownloader)</comment>
    <glob pattern="*${s.ext}"/>
  </mime-type>`
    )
    .join('\n');

  const mimeList = activeSpecs.map((s) => s.mimeType).join(';');
  const xdgDefaults = activeSpecs
    .map((s) => `xdg-mime default blooddownloader.desktop ${s.mimeType}`)
    .join('\n');

  return {
    filename: 'install-blooddownloader-mime-linux.sh',
    mimeType: 'text/x-shellscript;charset=utf-8',
    summary: `Script freedesktop.org (.desktop + MIME) pour ${activeSpecs.map((s) => s.ext).join(', ')}`,
    content: `#!/usr/bin/env bash
set -euo pipefail

mkdir -p "$HOME/.local/share/mime/packages" "$HOME/.local/share/applications"

cat <<'EOF' > "$HOME/.local/share/mime/packages/blooddownloader-jd.xml"
<?xml version="1.0" encoding="UTF-8"?>
<mime-info xmlns="http://www.freedesktop.org/standards/shared-mime-info">
${mimeXml}
</mime-info>
EOF

cat <<'EOF' > "$HOME/.local/share/applications/blooddownloader.desktop"
[Desktop Entry]
Type=Application
Name=BloodDownloader
Comment=Gestionnaire de téléchargements natif Rust compatible JDownloader
Exec=blooddownloader --open-container %U
Icon=blooddownloader
Terminal=false
Categories=Network;FileTransfer;
MimeType=${mimeList};
EOF

update-mime-database "$HOME/.local/share/mime"
update-desktop-database "$HOME/.local/share/applications" || true
${xdgDefaults}

echo "Associations JDownloader enregistrées pour BloodDownloader."
`,
  };
}

export const SAMPLE_CRAWLJOB_CONTENT = `# JDownloader FolderWatch (.crawljob) — Pack Blender 4K + Miroirs
text=https://1fichier.com/?jd901&filename=Cinema_LUTs_Pack_4K.part1.rar\\nhttps://1fichier.com/?jd902&filename=Cinema_LUTs_Pack_4K.part2.rar\\nhttps://gofile.io/d/lut4k/Cinema_LUTs_Pack_4K.part1.rar\\nhttps://gofile.io/d/lut4k/Cinema_LUTs_Pack_4K.part2.rar
packageName=Cinema LUTs Pack 4K (CrawlJob)
downloadFolder=~/Téléchargements/BloodDownloader/Archives/Cinema_LUTs_4K
priority=HIGH
extractAfterDownload=TRUE
autoStart=TRUE
enabled=TRUE`;

export const SAMPLE_META4_CONTENT = `<?xml version="1.0" encoding="UTF-8"?>
<metalink xmlns="urn:ietf:params:xml:ns:metalink">
  <file name="fedora-workstation-42-x86_64.iso">
    <size>2480000000</size>
    <hash type="sha-256">9b21e8c4f0a123456789abcdef0123456789abcdef0123456789abcdef123456</hash>
    <url priority="1">https://releases.ubuntu.com/26.04/fedora-workstation-42-x86_64.iso</url>
    <url priority="2">https://archive.org/download/fedora-42/fedora-workstation-42-x86_64.iso</url>
  </file>
</metalink>`;
