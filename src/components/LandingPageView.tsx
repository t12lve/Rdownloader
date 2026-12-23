import React, { useState } from 'react';
import {
  BLOODDOWNLOADER_VERSION,
  downloadGitHubPagesZip,
  downloadWindowsInstallerZip,
} from '../core/installerBuilder';
import { BloodDownloaderLogo } from './RDownloaderLogo';

const BASE_URL = import.meta.env?.BASE_URL ?? './';
const APP_PREVIEW_PNG_URL = `${BASE_URL}docs/app-preview.png`;
const APP_PREVIEW_WEBP_URL = `${BASE_URL}docs/app-preview.webp`;
const HERO_SPLASH_WEBP_URL = `${BASE_URL}docs/hero-splash.webp`;
const HERO_SPLASH_JPG_URL = `${BASE_URL}docs/hero-splash.jpg`;
const CTA_RIBBON_WEBP_URL = `${BASE_URL}docs/cta-ribbon.webp`;
const CTA_RIBBON_JPG_URL = `${BASE_URL}docs/cta-ribbon.jpg`;
const DOCS_PREVIEW_URL = `${BASE_URL}docs/index.html`;

type PlatformTab = 'windows' | 'linux' | 'macos';
type DemoScenario = 'archive' | 'iso';

interface LandingPageViewProps {
  onNotify: (message: string) => void;
}

const FEATURES = [
  {
    num: '01',
    title: 'Collecteur de liens intelligent',
    copy: 'Collez un message entier de forum ou du HTML : extraction des URLs valides, suppression des traqueurs (utm_*, fbclid, gclid), déduplication exacte et regroupement des archives multi-parties (.part1.rar, .7z.001).',
  },
  {
    num: '02',
    title: 'Fusion automatique des miroirs',
    copy: 'Un même fichier présent sur 1Fichier et Gofile est fusionné sur une seule entrée. En cas de coupure ou de quota atteint, BloodDownloader bascule tout seul sur le miroir de secours.',
  },
  {
    num: '03',
    title: 'Moteur HTTP Range, SHA-256 & anti-veille',
    copy: 'Téléchargements multi-segments calibrés par le benchmark intégré (Discret, Moyen, Max), vérification SHA-256 + BLAKE3 et maintien éveillé natif sous Windows, Linux et macOS.',
  },
  {
    num: '04',
    title: 'Règles Packagizer & extraction auto',
    copy: 'Routage automatique vers vos dossiers (.iso, releases GitHub, archives), priorités personnalisées, filtrage des fichiers parasites (.nfo) et extraction dès la fin du transfert.',
  },
  {
    num: '05',
    title: 'Compatibilité conteneurs JDownloader',
    copy: 'Import et export natifs .dlc, .crawljob, .meta4, .metalink, .ccf, .rsdf et .jdc avec associations de fichiers Windows enregistrées dès l’installation.',
  },
  {
    num: '06',
    title: 'Serveur MCP & bilans annuels',
    copy: 'Lancez blooddownloader --mcp pour piloter la file en JSON-RPC 2.0 (7 outils stdio) depuis Claude Desktop, Cursor ou VS Code, et exportez vos bilans mensuels en PNG.',
  },
] as const;

const SCENARIOS: Record<
  DemoScenario,
  {
    label: string;
    inCount: string;
    raw: string;
    outBadge: string;
    pkgName: string;
    route: string;
    files: Array<{ name: string; meta: string }>;
    summary: string[];
  }
> = {
  archive: {
    label: 'Archive multi-miroirs (.rar)',
    inCount: '6 lignes copiées',
    raw: [
      'https://1fichier.com/?b44p1&utm_source=forum&fbclid=99a#top',
      'https://gofile.io/d/b44p1/Blender_4.4_Studio_Assets.part1.rar',
      'https://1fichier.com/?b44p1&utm_source=forum',
      'https://1fichier.com/?b44p2&utm_medium=share',
      'https://gofile.io/d/b44p2/Blender_4.4_Studio_Assets.part2.rar',
      'https://rapidgator.net/file/pub91/LISEZMOI_SPAM.nfo',
    ].join('\n'),
    outBadge: 'Extraction auto · 6 segments',
    pkgName: 'Blender 4.4 Studio Assets',
    route: 'Dossier : Archives multi-parties/',
    files: [
      { name: 'Blender_4.4_Studio_Assets.part1.rar', meta: '1Fichier + Gofile (2 miroirs) · 610 Mo' },
      { name: 'Blender_4.4_Studio_Assets.part2.rar', meta: '1Fichier + Gofile (2 miroirs) · 610 Mo' },
    ],
    summary: ['✓ 2 traqueurs retirés', '✓ 1 doublon supprimé', '✓ 2 miroirs fusionnés', '✓ LISEZMOI_SPAM.nfo filtré'],
  },
  iso: {
    label: 'Image ISO + SHA-256',
    inCount: '4 lignes copiées',
    raw: [
      'https://releases.ubuntu.com/26.04/ubuntu-26.04-desktop-amd64.iso?ref=newsletter',
      'https://mirror.eu.ubuntu.com/26.04/ubuntu-26.04-desktop-amd64.iso',
      'https://releases.ubuntu.com/26.04/SHA256SUMS.gpg',
      'https://releases.ubuntu.com/26.04/ubuntu-26.04-desktop-amd64.iso?ref=newsletter',
    ].join('\n'),
    outBadge: 'Priorité haute · 8 segments · SHA-256',
    pkgName: 'Ubuntu 26.04 LTS Desktop',
    route: 'Dossier : Images ISO & Systèmes/',
    files: [
      { name: 'ubuntu-26.04-desktop-amd64.iso', meta: 'Ubuntu Mirrors (2 miroirs) · 3,2 Go' },
      { name: 'SHA256SUMS.gpg', meta: 'Ubuntu Mirrors · 813 Ko · Vérif. SHA-256' },
    ],
    summary: ['✓ Paramètre ref= retiré', '✓ 1 doublon supprimé', '✓ Miroir UE fusionné', '✓ Règle ISO appliquée'],
  },
};

const COMPARE_ROWS = [
  {
    label: 'Runtime & démarrage',
    bd: 'Binaire natif Blood (2,3 Mo), ouverture instantanée sans JVM',
    jd: 'Machine virtuelle Java (JVM) obligatoire',
  },
  {
    label: 'Mémoire vive',
    bd: 'Empreinte légère, conçu pour tourner en fond sans ralentir le PC',
    jd: 'Plusieurs centaines de Mo de RAM occupés par la JVM',
  },
  {
    label: 'Installeur & transparence',
    bd: '100 % open source (MIT / Apache-2.0), zéro adware, zéro télémétrie',
    jd: 'Installeur principal livré avec offres tierces (sauf build sans pub)',
  },
  {
    label: 'Conteneurs pris en charge',
    bd: '.dlc, .crawljob, .meta4, .metalink, .ccf, .rsdf, .jdc',
    jd: '.dlc, .crawljob, .ccf, .rsdf',
  },
  {
    label: 'Automatisation IA (MCP)',
    bd: 'Serveur MCP stdio intégré (7 outils JSON-RPC 2.0)',
    jd: 'Absent nativement',
  },
  {
    label: 'Désinstallation Windows',
    bd: 'Entrée standard Paramètres > Applications + nettoyage complet du registre',
    jd: 'Désinstalleur Java dédié',
  },
] as const;

const PLATFORM_TABS: Record<
  PlatformTab,
  {
    tabLabel: string;
    heading: string;
    copy: string;
    bullets: string[];
    primaryLabel: string;
    primaryHref: string;
    secondaryLabel: string;
    secondaryHref: string;
    cmdLabel: string;
    cmd: string;
  }
> = {
  windows: {
    tabLabel: 'Windows (x64)',
    heading: `Installeur Windows x64 (.exe) — v${BLOODDOWNLOADER_VERSION}`,
    copy: 'Installeur NSIS compilé installant BloodDownloader.exe (GUI Dracula sans console) et blooddownloader-cli.exe (CLI + MCP) dans C:\\Program Files\\BloodDownloader.',
    bullets: [
      'Vrai exécutable natif Windows x64 avec icône rubis embarquée',
      'Associe automatiquement .dlc, .crawljob, .meta4, .ccf et .rsdf',
      'Désinstallation propre depuis Paramètres > Applications',
    ],
    primaryLabel: 'Télécharger BloodDownloader-Setup-x64.exe',
    primaryHref: 'https://github.com/t12lve/Rdownloader/releases/latest/download/BloodDownloader-Setup-x64.exe',
    secondaryLabel: 'Version portable (.zip)',
    secondaryHref: 'https://github.com/t12lve/Rdownloader/releases/latest/download/BloodDownloader-windows-x64-portable.zip',
    cmdLabel: 'Installation silencieuse ou MCP (PowerShell)',
    cmd: '.\\BloodDownloader-Setup-x64.exe /S\n& "C:\\Program Files\\BloodDownloader\\blooddownloader-cli.exe" --mcp',
  },
  linux: {
    tabLabel: 'Linux (x64)',
    heading: `Paquet Linux .deb & Archive universelle — v${BLOODDOWNLOADER_VERSION}`,
    copy: 'Inclut le binaire natif compilé en Blood (/usr/bin/blooddownloader, 2,3 Mo), le lanceur desktop (/usr/bin/blooddownloader-app), l’icône rubis et les associations MIME.',
    bullets: [
      'Installeur natif Debian / Ubuntu / Mint (.deb) avec lanceur Bureau',
      'Archive universelle (.tar.gz + ./install.sh) pour Arch, Fedora, openSUSE',
      'Mode serveur MCP natif : blooddownloader --mcp',
    ],
    primaryLabel: 'Télécharger BloodDownloader-linux-x64.deb',
    primaryHref: 'https://github.com/t12lve/Rdownloader/releases/latest/download/BloodDownloader-linux-x64.deb',
    secondaryLabel: 'Archive universelle (.tar.gz)',
    secondaryHref: 'https://github.com/t12lve/Rdownloader/releases/latest/download/BloodDownloader-linux-x64.tar.gz',
    cmdLabel: 'Ubuntu / Debian (.deb)',
    cmd: 'curl -LO https://github.com/t12lve/Rdownloader/releases/latest/download/BloodDownloader-linux-x64.deb\nsudo apt install ./BloodDownloader-linux-x64.deb',
  },
  macos: {
    tabLabel: 'macOS (Apple Silicon & Intel)',
    heading: `Image disque macOS (.dmg) — v${BLOODDOWNLOADER_VERSION}`,
    copy: 'Image disque .dmg contenant le bundle natif BloodDownloader.app (icône rubis .icns, interface Dracula embarquée et serveur MCP).',
    bullets: [
      'Glisser-déposer direct de BloodDownloader.app dans Applications',
      'Binaires Mach-O natifs Apple Silicon (arm64) et Intel (x64)',
      'Compatible Claude Desktop & Cursor via BloodDownloader --mcp',
    ],
    primaryLabel: 'Télécharger macOS Apple Silicon (.dmg)',
    primaryHref: 'https://github.com/t12lve/Rdownloader/releases/latest/download/BloodDownloader-macos-arm64.dmg',
    secondaryLabel: 'macOS Intel x64 (.dmg)',
    secondaryHref: 'https://github.com/t12lve/Rdownloader/releases/latest/download/BloodDownloader-macos-x64.dmg',
    cmdLabel: 'Terminal macOS (premier lancement & MCP)',
    cmd: 'xattr -dr com.apple.quarantine /Applications/BloodDownloader.app\n/Applications/BloodDownloader.app/Contents/MacOS/BloodDownloader --mcp',
  },
};

export const LandingPageView: React.FC<LandingPageViewProps> = ({ onNotify }) => {
  const [scenario, setScenario] = useState<DemoScenario>('archive');
  const [platform, setPlatform] = useState<PlatformTab>('windows');
  const [downloadingInstaller, setDownloadingInstaller] = useState(false);
  const [exportingPages, setExportingPages] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState<PlatformTab | null>(null);

  const activeScenario = SCENARIOS[scenario];
  const activePlatform = PLATFORM_TABS[platform];

  const handleDownloadInstaller = async () => {
    setDownloadingInstaller(true);
    try {
      await downloadWindowsInstallerZip(BLOODDOWNLOADER_VERSION);
      onNotify(`Kit Windows BloodDownloader v${BLOODDOWNLOADER_VERSION} téléchargé`);
    } finally {
      setDownloadingInstaller(false);
    }
  };

  const handleExportGitHubPages = async () => {
    setExportingPages(true);
    try {
      await downloadGitHubPagesZip(APP_PREVIEW_PNG_URL, BLOODDOWNLOADER_VERSION);
      onNotify('Archive GitHub Pages BloodDownloader (docs/ + workflows) exportée');
    } finally {
      setExportingPages(false);
    }
  };

  const handleCopyCommand = async (tab: PlatformTab, command: string) => {
    try {
      await navigator.clipboard.writeText(command);
      setCopiedCmd(tab);
      onNotify('Commande copiée dans le presse-papiers');
      setTimeout(() => setCopiedCmd(null), 1800);
    } catch {
      // Ignore in restricted clipboard environments
    }
  };

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden bg-[#0A090E] text-[#F4F1EE]">
      {/* Sticky Preview Utility Bar */}
      <div className="sticky top-0 z-20 border-b border-white/[0.09] bg-[#0A090E]/90 backdrop-blur-md px-6 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2.5">
            <BloodDownloaderLogo size={26} />
            <span className="font-editorial text-xl font-bold tracking-wide text-[#F4F1EE]">
              <span className="text-[#E5485B]">Blood</span>Downloader
            </span>
            <span className="text-xs font-mono text-[#8B899E]">
              Aperçu GitHub Pages · v{BLOODDOWNLOADER_VERSION}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportGitHubPages}
              disabled={exportingPages}
              className="px-3 py-1.5 rounded-md border border-white/15 bg-[#171622] hover:bg-[#1E1D2D] text-xs font-semibold text-[#F4F1EE] transition-colors disabled:opacity-60"
            >
              {exportingPages ? 'Export…' : 'Exporter docs/ (ZIP)'}
            </button>
            <a
              href={DOCS_PREVIEW_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-md bg-[#A81428] hover:bg-[#C41930] text-xs font-semibold text-white transition-colors"
            >
              Ouvrir la page statique ↗
            </a>
          </div>
        </div>
      </div>

      {/* HERO WITH CRIMSON LACQUER SPLASHES */}
      <section className="relative isolate px-6 py-16 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[560px] -z-10 overflow-hidden"
          style={{
            maskImage: 'linear-gradient(to bottom, transparent 0%, #000 12%, #000 72%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 12%, #000 72%, transparent 100%)',
          }}
          aria-hidden="true"
        >
          <picture>
            <source srcSet={HERO_SPLASH_WEBP_URL} type="image/webp" />
            <img
              src={HERO_SPLASH_JPG_URL}
              alt=""
              width={1344}
              height={756}
              className="w-full h-full object-cover object-top opacity-85"
            />
          </picture>
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 56% 72% at 50% 40%, rgba(10,9,14,0.88) 0%, rgba(10,9,14,0.52) 60%, rgba(10,9,14,0.08) 100%)',
            }}
          />
        </div>

        <div className="max-w-5xl mx-auto">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="font-editorial text-4xl sm:text-6xl font-bold tracking-tight text-[#F4F1EE] leading-[1.04]">
              Téléchargez à pleine vitesse.
              <br />
              Sans Java, <em className="italic font-semibold text-[#E5485B]">sans lourdeur.</em>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#A7A6B8] leading-relaxed">
              BloodDownloader est un gestionnaire de téléchargements natif écrit en{' '}
              <strong className="text-[#F4F1EE]">Blood</strong> (binaire de 2,3 Mo) pour Linux, macOS et Windows.
              Collez vos liens en vrac ou ouvrez un fichier{' '}
              <code className="font-mono text-sm bg-white/[0.07] border border-white/10 px-1.5 py-0.5 rounded text-[#F4F1EE]">
                .dlc
              </code>{' '}
              : il nettoie les traqueurs, fusionne les miroirs de secours, télécharge en parallèle sur plusieurs
              segments et vérifie vos fichiers en SHA-256 + BLAKE3.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleDownloadInstaller}
                disabled={downloadingInstaller}
                className="rd-btn-primary px-5 py-3 rounded-lg text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                {downloadingInstaller ? 'Préparation…' : 'Télécharger pour Windows (x64)'}
              </button>
              <a
                href="https://github.com/t12lve/Rdownloader/releases/latest"
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3 rounded-lg border border-white/18 bg-[#171622] hover:bg-[#1E1D2D] text-[#F4F1EE] text-sm font-semibold transition-colors"
              >
                Releases GitHub (Blood natif)
              </a>
            </div>
          </div>

          {/* Real App Screenshot Showcase */}
          <figure className="mt-12 rounded-xl border border-white/12 bg-[#09090D] shadow-2xl overflow-hidden">
            <div
              className="flex items-center justify-between px-4 py-2.5 bg-[#111018] border-b border-white/[0.08] text-xs font-mono text-[#A7A6B8]"
              aria-hidden="true"
            >
              <div className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#A81428]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#2B293A]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#2B293A]" />
              </div>
              <span>blooddownloader — Téléchargements actifs · 149 hébergeurs</span>
              <span>v{BLOODDOWNLOADER_VERSION}</span>
            </div>
            <picture>
              <source srcSet={APP_PREVIEW_WEBP_URL} type="image/webp" />
              <img
                src={APP_PREVIEW_PNG_URL}
                alt="Capture réelle de l'interface BloodDownloader téléchargeant Ubuntu 26.04 ISO sur 8 segments et Blender 4.4 Assets sur 1Fichier"
                width={1440}
                height={860}
                className="w-full h-auto block"
              />
            </picture>
          </figure>
        </div>
      </section>

      {/* KEY METRICS */}
      <section className="border-y border-white/[0.09] bg-[#111018] px-6">
        <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
          <div className="py-6 sm:px-5 first:sm:pl-0">
            <p className="font-editorial text-2xl font-bold text-[#F4F1EE]">0 Mo de JVM</p>
            <p className="mt-1 text-xs text-[#A7A6B8] leading-relaxed">
              Binaire Blood natif (2,3 Mo). Démarrage instantané, sans Java ni publicité.
            </p>
          </div>
          <div className="py-6 sm:px-5">
            <p className="font-editorial text-2xl font-bold text-[#F4F1EE]">149 hébergeurs</p>
            <p className="mt-1 text-xs text-[#A7A6B8] leading-relaxed">
              1Fichier, Gofile, MEGA, Pixeldrain, Real-Debrid, HuggingFace Hub, GitHub…
            </p>
          </div>
          <div className="py-6 sm:px-5">
            <p className="font-editorial text-2xl font-bold text-[#F4F1EE]">Multi-segments</p>
            <p className="mt-1 text-xs text-[#A7A6B8] leading-relaxed">
              Requêtes HTTP Range parallèles + empreintes SHA-256 &amp; BLAKE3.
            </p>
          </div>
          <div className="py-6 sm:px-5 last:sm:pr-0">
            <p className="font-editorial text-2xl font-bold text-[#F4F1EE]">20 langues &amp; MCP</p>
            <p className="mt-1 text-xs text-[#A7A6B8] leading-relaxed">
              Support RTL complet et serveur MCP stdio pour Claude Desktop / Cursor.
            </p>
          </div>
        </div>
      </section>

      {/* CONCRETE FEATURES */}
      <section className="px-6 py-16 max-w-5xl mx-auto">
        <p className="text-xs font-mono font-semibold uppercase tracking-widest text-[#D4AF7A]">
          Ce que fait le logiciel
        </p>
        <h2 className="mt-2 font-editorial text-3xl sm:text-4xl font-bold text-[#F4F1EE]">
          Taillé pour récupérer vos fichiers vite, proprement et sans surveillance.
        </h2>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 border-t border-white/[0.09]">
          {FEATURES.map((item, idx) => (
            <article
              key={item.num}
              className={`py-7 border-b border-white/[0.09] ${
                idx % 2 === 1 ? 'md:pl-8 md:border-l md:border-white/[0.09]' : 'md:pr-8'
              }`}
            >
              <span className="font-mono text-xs font-semibold text-[#D4AF7A]">{item.num}</span>
              <h3 className="mt-1.5 font-editorial text-2xl font-bold text-[#F4F1EE]">{item.title}</h3>
              <p className="mt-2 text-sm text-[#A7A6B8] leading-relaxed">{item.copy}</p>
            </article>
          ))}
        </div>
      </section>

      {/* INTERACTIVE BEFORE / AFTER LINKGRABBER */}
      <section className="border-y border-white/[0.09] bg-[#111018] px-6 py-16">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-mono font-semibold uppercase tracking-widest text-[#D4AF7A]">En pratique</p>
              <h2 className="mt-1.5 font-editorial text-3xl font-bold text-[#F4F1EE]">
                Collez du texte en vrac. Obtenez un paquet prêt à partir.
              </h2>
            </div>
            <div className="inline-flex flex-wrap gap-2" role="group" aria-label="Exemples LinkGrabber">
              {(['archive', 'iso'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setScenario(key)}
                  aria-pressed={scenario === key}
                  className={`px-3.5 py-2 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                    scenario === key
                      ? 'bg-[#A81428] border-[#C41930] text-white'
                      : 'bg-[#0A090E] border-white/15 text-[#A7A6B8] hover:text-[#F4F1EE]'
                  }`}
                >
                  {SCENARIOS[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-lg border border-white/[0.09] bg-[#0A090E] text-[#D6D4E3] overflow-hidden flex flex-col">
              <div className="px-4 py-2.5 bg-white/[0.02] border-b border-white/[0.08] flex items-center justify-between text-xs font-mono text-[#8B899E]">
                <span>ENTRÉE PRESSE-PAPIERS (BRUTE)</span>
                <span>{activeScenario.inCount}</span>
              </div>
              <pre className="p-4 text-xs font-mono leading-relaxed whitespace-pre-wrap break-all m-0 flex-1">
                {activeScenario.raw}
              </pre>
            </div>

            <div className="rounded-lg border border-[#C41930]/35 bg-[#171622] overflow-hidden flex flex-col">
              <div className="px-4 py-2.5 bg-white/[0.02] border-b border-[#C41930]/25 flex items-center justify-between text-xs font-mono text-[#D4AF7A]">
                <span>PAQUET GÉNÉRÉ PAR BLOODDOWNLOADER</span>
                <span>{activeScenario.outBadge}</span>
              </div>
              <div className="p-4 flex flex-col gap-3 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-editorial text-2xl font-bold text-[#F4F1EE]">{activeScenario.pkgName}</h3>
                  <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-[#B8162C]/15 border border-[#C41930]/35 text-[#F8B4BE]">
                    {activeScenario.route}
                  </span>
                </div>
                <ul className="space-y-2">
                  {activeScenario.files.map((file) => (
                    <li
                      key={file.name}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md border border-white/[0.08] bg-[#0A090E] text-xs font-mono"
                    >
                      <span className="font-semibold text-[#F4F1EE]">{file.name}</span>
                      <span className="text-[#A7A6B8]">{file.meta}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-2.5 border-t border-white/[0.08] flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-emerald-400">
                  {activeScenario.summary.map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* COMPARISON TABLE */}
      <section className="px-6 py-16 max-w-5xl mx-auto">
        <p className="text-xs font-mono font-semibold uppercase tracking-widest text-[#D4AF7A]">Comparatif concret</p>
        <h2 className="mt-1.5 font-editorial text-3xl font-bold text-[#F4F1EE]">
          Pourquoi passer de JDownloader 2 à BloodDownloader ?
        </h2>

        <div className="mt-6 rounded-lg border border-white/[0.09] bg-[#111018] overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#171622] border-b border-white/[0.09] text-xs font-mono uppercase tracking-wider text-[#8B899E]">
                <th className="py-3.5 px-4">Critère</th>
                <th className="py-3.5 px-4 text-[#F4F1EE] border-t-2 border-[#C41930]">
                  BloodDownloader (Blood natif)
                </th>
                <th className="py-3.5 px-4">JDownloader 2</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.08]">
              {COMPARE_ROWS.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className="py-3.5 px-4 font-semibold text-[#F4F1EE] align-top">
                    {row.label}
                  </th>
                  <td className="py-3.5 px-4 bg-[#B8162C]/[0.06] text-[#F4F1EE] font-medium align-top">
                    <span className="text-emerald-400 font-bold mr-1.5" aria-hidden="true">
                      ✓
                    </span>
                    {row.bd}
                  </td>
                  <td className="py-3.5 px-4 text-[#A7A6B8] align-top">{row.jd}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* MULTI-OS DOWNLOADS WITH CRIMSON LACQUER RIBBON */}
      <section className="relative isolate border-t border-white/[0.09] bg-[#111018] px-6 pt-16 pb-24 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[280px] -z-10 overflow-hidden"
          style={{
            maskImage: 'linear-gradient(to bottom, transparent 0%, #000 32%, #000 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 32%, #000 100%)',
          }}
          aria-hidden="true"
        >
          <picture>
            <source srcSet={CTA_RIBBON_WEBP_URL} type="image/webp" />
            <img
              src={CTA_RIBBON_JPG_URL}
              alt=""
              width={1344}
              height={756}
              className="w-full h-full object-cover object-bottom opacity-70"
            />
          </picture>
        </div>

        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-mono font-semibold uppercase tracking-widest text-[#D4AF7A]">Installation</p>
          <h2 className="mt-1.5 font-editorial text-3xl font-bold text-[#F4F1EE]">
            Installez BloodDownloader sur votre machine.
          </h2>

          <div
            className="mt-6 flex flex-wrap gap-2 pb-3 border-b border-white/[0.09]"
            role="tablist"
            aria-label="Système d'exploitation"
          >
            {(['windows', 'linux', 'macos'] as const).map((osKey) => (
              <button
                key={osKey}
                type="button"
                role="tab"
                aria-selected={platform === osKey}
                onClick={() => setPlatform(osKey)}
                className={`px-4 py-2 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                  platform === osKey
                    ? 'bg-[#A81428] border-[#C41930] text-white'
                    : 'bg-[#0A090E] border-white/15 text-[#A7A6B8] hover:text-[#F4F1EE]'
                }`}
              >
                {PLATFORM_TABS[osKey].tabLabel}
              </button>
            ))}
          </div>

          <div className="mt-5 rounded-lg border border-white/[0.09] bg-[#111018]/92 backdrop-blur-md p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h3 className="font-editorial text-2xl font-bold text-[#F4F1EE]">{activePlatform.heading}</h3>
              <p className="mt-2 text-sm text-[#A7A6B8] leading-relaxed">{activePlatform.copy}</p>
              <ul className="mt-3 space-y-1.5 text-sm text-[#A7A6B8] list-disc pl-5">
                {activePlatform.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <a
                  href={activePlatform.primaryHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rd-btn-primary px-4 py-2.5 rounded-lg text-xs font-semibold"
                >
                  {activePlatform.primaryLabel}
                </a>
                <a
                  href={activePlatform.secondaryHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-lg border border-white/15 bg-[#171622] hover:bg-[#1E1D2D] text-xs font-semibold text-[#F4F1EE] transition-colors"
                >
                  {activePlatform.secondaryLabel}
                </a>
                {platform === 'windows' && (
                  <button
                    type="button"
                    onClick={handleDownloadInstaller}
                    disabled={downloadingInstaller}
                    className="px-3.5 py-2.5 rounded-lg border border-white/10 text-xs font-medium text-[#A7A6B8] hover:text-[#F4F1EE] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    Kit PowerShell (.zip)
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-lg bg-[#07060A] border border-white/[0.09] overflow-hidden flex flex-col">
              <div className="px-3.5 py-2 bg-[#171622] border-b border-white/[0.08] flex items-center justify-between text-xs font-mono text-[#8B899E]">
                <span>{activePlatform.cmdLabel}</span>
                <button
                  type="button"
                  onClick={() => handleCopyCommand(platform, activePlatform.cmd)}
                  className="px-2.5 py-1 rounded border border-white/15 text-[#F4F1EE] hover:bg-[#B8162C]/20 hover:border-[#C41930] transition-colors cursor-pointer"
                >
                  {copiedCmd === platform ? 'Copié' : 'Copier'}
                </button>
              </div>
              <pre className="p-4 text-xs font-mono text-[#F4F1EE] leading-relaxed overflow-x-auto m-0">
                {activePlatform.cmd}
              </pre>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
