import React, { useState } from 'react';
import {
  RDOWNLOADER_VERSION,
  downloadGitHubPagesZip,
  downloadWindowsInstallerZip,
} from '../core/installerBuilder';
import { RDownloaderLogo } from './RDownloaderLogo';

const BASE_URL = import.meta.env?.BASE_URL ?? '/';
const APP_PREVIEW_PNG_URL = `${BASE_URL}docs/app-preview.png`;
const APP_PREVIEW_WEBP_URL = `${BASE_URL}docs/app-preview.webp`;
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
    copy: 'Un même fichier présent sur 1Fichier et Gofile est fusionné sur une seule entrée. En cas de coupure ou de quota atteint, RDownloader bascule tout seul sur le miroir de secours.',
  },
  {
    num: '03',
    title: 'Moteur HTTP Range, SHA-256 & anti-veille',
    copy: 'Téléchargements multi-segments calibrés par le benchmark intégré (Discret, Moyen, Max), vérification SHA-256 et maintien éveillé natif sous Windows, Linux et macOS.',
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
    title: 'Serveur MCP & suivi de volume',
    copy: 'Lancez rdownloader --mcp pour piloter la file en JSON-RPC 2.0 (7 outils stdio) depuis Claude Desktop, Cursor ou VS Code, et exportez vos bilans mensuels en PNG.',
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
    rd: 'Binaire natif Blood (2,3 Mo), ouverture instantanée sans JVM',
    jd: 'Machine virtuelle Java (JVM) obligatoire',
  },
  {
    label: 'Mémoire vive',
    rd: 'Empreinte légère, conçu pour tourner en fond sans ralentir le PC',
    jd: 'Plusieurs centaines de Mo de RAM occupés par la JVM',
  },
  {
    label: 'Installeur & transparence',
    rd: '100 % open source (MIT / Apache-2.0), zéro adware, zéro télémétrie',
    jd: 'Installeur principal livré avec offres tierces (sauf build sans pub)',
  },
  {
    label: 'Conteneurs pris en charge',
    rd: '.dlc, .crawljob, .meta4, .metalink, .ccf, .rsdf, .jdc',
    jd: '.dlc, .crawljob, .ccf, .rsdf',
  },
  {
    label: 'Automatisation IA (MCP)',
    rd: 'Serveur MCP stdio intégré (7 outils JSON-RPC 2.0)',
    jd: 'Absent nativement',
  },
  {
    label: 'Désinstallation Windows',
    rd: 'Entrée standard Paramètres > Applications + nettoyage complet du registre',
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
    cmdLabel: string;
    cmd: string;
  }
> = {
  windows: {
    tabLabel: 'Windows (x64)',
    heading: `Installeur Windows x64 — v${RDOWNLOADER_VERSION}`,
    copy: 'Installation propre dans C:\\Program Files\\RDownloader avec icône multi-résolution, raccourcis Menu Démarrer/Bureau et désinstalleur Windows standard.',
    bullets: [
      'Associe automatiquement .dlc, .crawljob, .meta4, .ccf et .rsdf',
      'Anti-veille natif via Win32 SetThreadExecutionState',
      'Désinstallation propre depuis Paramètres > Applications',
    ],
    cmdLabel: 'PowerShell (installation rapide)',
    cmd: 'powershell -ExecutionPolicy Bypass -File .\\RDownloader-Setup.ps1',
  },
  linux: {
    tabLabel: 'Linux (x64)',
    heading: `Binaire natif Blood Linux x86_64 — v${RDOWNLOADER_VERSION}`,
    copy: 'Exécutable ELF natif (2,3 Mo) compilé avec Blood + Clang/LLD. Zéro JVM, HTTP Range parallèle, empreintes SHA-256 + BLAKE3 et serveur MCP intégré.',
    bullets: [
      'Zéro dépendance JVM — binaire natif autonome de 2,3 Mo',
      'Mode serveur MCP natif : ./rdownloader --mcp',
      'Compilable localement depuis native/ avec blood build',
    ],
    cmdLabel: 'Compilation native depuis les sources (Blood)',
    cmd: 'git clone https://github.com/t12lve/Rdownloader.git\ncd Rdownloader/native && blood build -o rdownloader',
  },
  macos: {
    tabLabel: 'macOS (Apple Silicon)',
    heading: `Binaire natif Blood macOS Apple Silicon (arm64) — v${RDOWNLOADER_VERSION}`,
    copy: 'Compilé nativement pour puces Apple Silicon avec Blood v0.0.19 et Xcode Command Line Tools.',
    bullets: [
      'Démarrage instantané, aucune émulation Rosetta ni JVM',
      'Compatible Claude Desktop & Cursor via rdownloader --mcp',
      'Code source ouvert vérifiable sur GitHub',
    ],
    cmdLabel: 'Compilation native Apple Silicon (Blood)',
    cmd: 'git clone https://github.com/t12lve/Rdownloader.git\ncd Rdownloader/native && blood build -o rdownloader',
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
      await downloadWindowsInstallerZip(RDOWNLOADER_VERSION);
      onNotify(`Kit Windows v${RDOWNLOADER_VERSION} téléchargé`);
    } finally {
      setDownloadingInstaller(false);
    }
  };

  const handleExportGitHubPages = async () => {
    setExportingPages(true);
    try {
      await downloadGitHubPagesZip(APP_PREVIEW_PNG_URL, RDOWNLOADER_VERSION);
      onNotify('Archive GitHub Pages (docs/ + workflows) exportée');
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
    <div className="h-full overflow-y-auto overflow-x-hidden bg-[#f8fafc] text-[#0f172a]">
      {/* Sticky Preview Utility Bar */}
      <div className="sticky top-0 z-20 border-b border-slate-200 bg-[#f8fafc]/95 backdrop-blur px-6 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2.5">
            <RDownloaderLogo size={24} className="shrink-0" />
            <span className="font-bold text-slate-900 tracking-tight">RDownloader</span>
            <span className="text-xs font-mono text-slate-500">Aperçu GitHub Pages · v{RDOWNLOADER_VERSION}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportGitHubPages}
              disabled={exportingPages}
              className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 transition-colors disabled:opacity-60"
            >
              {exportingPages ? 'Export…' : 'Exporter docs/ (ZIP)'}
            </button>
            <a
              href={DOCS_PREVIEW_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-md bg-[#c2410c] hover:bg-[#9a3412] text-xs font-semibold text-white transition-colors"
            >
              Ouvrir la page statique ↗
            </a>
          </div>
        </div>
      </div>

      {/* HERO */}
      <section className="px-6 py-14 max-w-5xl mx-auto">
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.1]">
            Téléchargez à plein débit. Sans Java, sans pub, sans lourdeur.
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed">
            RDownloader est un gestionnaire de téléchargements natif écrit en Blood (binaire de 2,3 Mo) pour Linux,
            macOS et Windows. Collez vos liens en vrac ou ouvrez un fichier <code className="font-mono text-sm bg-slate-200/70 px-1.5 py-0.5 rounded">.dlc</code> :
            il nettoie les traqueurs, fusionne les miroirs de secours, télécharge en parallèle sur plusieurs segments et
            vérifie vos fichiers en SHA-256 + BLAKE3.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleDownloadInstaller}
              disabled={downloadingInstaller}
              className="px-5 py-3 rounded-lg bg-[#c2410c] hover:bg-[#9a3412] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {downloadingInstaller ? 'Préparation…' : 'Télécharger pour Windows (x64)'}
            </button>
            <a
              href="https://github.com/t12lve/Rdownloader/releases/latest"
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold transition-colors"
            >
              Releases GitHub (Blood natif)
            </a>
          </div>
        </div>

        {/* Real App Screenshot Showcase */}
        <figure className="mt-10 rounded-xl border border-slate-800 bg-[#0b0e14] shadow-2xl overflow-hidden">
          <div
            className="flex items-center justify-between px-4 py-2.5 bg-[#111622] border-b border-slate-800 text-xs font-mono text-slate-400"
            aria-hidden="true"
          >
            <div className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
            </div>
            <span>rdownloader — Téléchargements actifs · 149 hébergeurs</span>
            <span>v{RDOWNLOADER_VERSION}</span>
          </div>
          <picture>
            <source srcSet={APP_PREVIEW_WEBP_URL} type="image/webp" />
            <img
              src={APP_PREVIEW_PNG_URL}
              alt="Capture réelle de l'interface RDownloader téléchargeant Ubuntu 26.04 ISO sur 8 segments et Blender 4.4 Assets sur 1Fichier"
              width={1440}
              height={860}
              className="w-full h-auto block"
            />
          </picture>
        </figure>
      </section>

      {/* KEY METRICS */}
      <section className="border-y border-slate-200 bg-white px-6">
        <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="py-6 sm:px-5 first:sm:pl-0">
            <p className="text-xl font-extrabold text-slate-900 tracking-tight">0 Mo de JVM</p>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Binaire Blood natif (2,3 Mo). Démarrage instantané, sans Java ni publicité.
            </p>
          </div>
          <div className="py-6 sm:px-5">
            <p className="text-xl font-extrabold text-slate-900 tracking-tight">149 hébergeurs</p>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              1Fichier, Gofile, MEGA, Pixeldrain, Real-Debrid, HuggingFace Hub, GitHub…
            </p>
          </div>
          <div className="py-6 sm:px-5">
            <p className="text-xl font-extrabold text-slate-900 tracking-tight">Multi-segments</p>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Requêtes HTTP Range parallèles + empreintes SHA-256 &amp; BLAKE3.
            </p>
          </div>
          <div className="py-6 sm:px-5 last:sm:pr-0">
            <p className="text-xl font-extrabold text-slate-900 tracking-tight">20 langues &amp; MCP</p>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Support RTL complet et serveur MCP stdio pour Claude Desktop / Cursor.
            </p>
          </div>
        </div>
      </section>

      {/* CONCRETE FEATURES */}
      <section className="px-6 py-14 max-w-5xl mx-auto">
        <p className="text-xs font-mono font-semibold uppercase tracking-wider text-[#c2410c]">
          Ce que fait le logiciel
        </p>
        <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Conçu pour récupérer des fichiers vite, proprement et sans surveillance.
        </h2>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 border-t border-slate-200">
          {FEATURES.map((item, idx) => (
            <article
              key={item.num}
              className={`py-6 border-b border-slate-200 ${idx % 2 === 1 ? 'md:pl-8 md:border-l' : 'md:pr-8'}`}
            >
              <span className="font-mono text-xs font-semibold text-[#c2410c]">{item.num}</span>
              <h3 className="mt-1.5 text-lg font-bold text-slate-900">{item.title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.copy}</p>
            </article>
          ))}
        </div>
      </section>

      {/* INTERACTIVE BEFORE / AFTER LINKGRABBER */}
      <section className="border-y border-slate-200 bg-white px-6 py-14">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-mono font-semibold uppercase tracking-wider text-[#c2410c]">En pratique</p>
              <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900">
                Collez du texte en vrac. Obtenez un paquet propre.
              </h2>
            </div>
            <div className="inline-flex flex-wrap gap-2" role="group" aria-label="Exemples LinkGrabber">
              {(['archive', 'iso'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setScenario(key)}
                  aria-pressed={scenario === key}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                    scenario === key
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {SCENARIOS[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-lg border border-slate-800 bg-[#0b0e14] text-slate-100 overflow-hidden flex flex-col">
              <div className="px-4 py-2.5 bg-[#131822] border-b border-slate-800 flex items-center justify-between text-xs font-mono text-slate-400">
                <span>ENTRÉE PRESSE-PAPIERS (BRUTE)</span>
                <span>{activeScenario.inCount}</span>
              </div>
              <pre className="p-4 text-xs font-mono leading-relaxed whitespace-pre-wrap break-all m-0 flex-1">
                {activeScenario.raw}
              </pre>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white overflow-hidden flex flex-col">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-mono text-slate-600">
                <span>PAQUET GÉNÉRÉ PAR RDOWNLOADER</span>
                <span>{activeScenario.outBadge}</span>
              </div>
              <div className="p-4 flex flex-col gap-3 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900">{activeScenario.pkgName}</h3>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-orange-50 border border-orange-200 text-[#c2410c]">
                    {activeScenario.route}
                  </span>
                </div>
                <ul className="space-y-2">
                  {activeScenario.files.map((file) => (
                    <li
                      key={file.name}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md border border-slate-200 bg-slate-50 text-xs font-mono"
                    >
                      <span className="font-semibold text-slate-900">{file.name}</span>
                      <span className="text-slate-600">{file.meta}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-2.5 border-t border-slate-200 flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-emerald-700">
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
      <section className="px-6 py-14 max-w-5xl mx-auto">
        <p className="text-xs font-mono font-semibold uppercase tracking-wider text-[#c2410c]">Comparatif concret</p>
        <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900">
          Pourquoi passer de JDownloader 2 à RDownloader ?
        </h2>

        <div className="mt-6 rounded-lg border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200">
                <th scope="col" className="px-4 py-3 font-bold text-slate-900">Critère</th>
                <th scope="col" className="px-4 py-3 font-bold text-[#c2410c]">RDownloader (Blood natif)</th>
                <th scope="col" className="px-4 py-3 font-bold text-slate-700">JDownloader 2 (Java)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {COMPARE_ROWS.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className="px-4 py-3 font-semibold text-slate-900 align-top">
                    {row.label}
                  </th>
                  <td className="px-4 py-3 text-slate-900 bg-orange-50/40 align-top">{row.rd}</td>
                  <td className="px-4 py-3 text-slate-600 align-top">{row.jd}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* MULTI-OS DOWNLOADS */}
      <section className="border-t border-slate-200 bg-white px-6 py-14">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-mono font-semibold uppercase tracking-wider text-[#c2410c]">Installation</p>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900">
            Windows, Linux et macOS
          </h2>

          <div className="mt-6 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-wrap border-b border-slate-200 bg-slate-50 px-3" role="tablist">
              {(['windows', 'linux', 'macos'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={platform === tab}
                  onClick={() => setPlatform(tab)}
                  className={`px-4 py-3 text-sm font-semibold border-b-2 -mb-px transition-colors cursor-pointer ${
                    platform === tab
                      ? 'border-[#ea580c] text-slate-900 font-bold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {PLATFORM_TABS[tab].tabLabel}
                </button>
              ))}
            </div>

            <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{activePlatform.heading}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{activePlatform.copy}</p>
                <ul className="mt-4 space-y-1.5 text-sm text-slate-600 list-disc pl-5">
                  {activePlatform.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
                <div className="mt-5 flex flex-wrap gap-2.5">
                  {platform === 'windows' ? (
                    <button
                      type="button"
                      onClick={handleDownloadInstaller}
                      disabled={downloadingInstaller}
                      className="px-4 py-2.5 rounded-lg bg-[#c2410c] hover:bg-[#9a3412] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {downloadingInstaller ? 'Préparation…' : 'Télécharger le kit Windows (.zip)'}
                    </button>
                  ) : (
                    <a
                      href="https://github.com/t12lve/Rdownloader/releases/latest"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 rounded-lg bg-[#c2410c] hover:bg-[#9a3412] text-white text-sm font-semibold transition-colors"
                    >
                      Télécharger sur GitHub Releases
                    </a>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-4 text-slate-100">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-xs font-mono text-slate-400">{activePlatform.cmdLabel}</span>
                  <button
                    type="button"
                    onClick={() => handleCopyCommand(platform, activePlatform.cmd)}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-mono text-slate-100 cursor-pointer"
                  >
                    {copiedCmd === platform ? 'Copié' : 'Copier'}
                  </button>
                </div>
                <pre className="m-0 text-xs font-mono leading-relaxed whitespace-pre-wrap break-words">
                  {activePlatform.cmd}
                </pre>
              </div>
            </div>
          </div>

          <footer className="mt-10 pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <span>RDownloader v{RDOWNLOADER_VERSION} · Open source (MIT / Apache-2.0)</span>
            <span>Dossier publié : docs/index.html + .github/workflows/deploy-pages.yml</span>
          </footer>
        </div>
      </section>
    </div>
  );
};
