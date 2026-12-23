import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FolderArchive,
  Laptop,
  Monitor,
  PackageCheck,
  PanelTop,
  Terminal,
} from 'lucide-react';
import type { TranslationDictionary } from '../core/i18n';
import {
  RDOWNLOADER_VERSION,
  base64ToUint8Array,
  downloadWindowsInstallerZip,
} from '../core/installerBuilder';
import { RDOWNLOADER_ICO_BASE64, RDOWNLOADER_ICO_BYTES } from '../core/installerIconData';
import type { HosterPlugin, OsPlatform, PackagizerRule } from '../core/types';
import { buildRustProjectFiles, downloadRustProjectZip } from '../rustExport/rustProjectFiles';
import { RDOWNLOADER_LOGO_SVG, RDownloaderLogo } from './RDownloaderLogo';

const APP_ICON_IMG = `${import.meta.env?.BASE_URL ?? '/'}src/assets/images/blooddownloader_app_icon_1797966651680.jpg`;

interface RustNativeViewProps {
  t: TranslationDictionary;
  hosters: HosterPlugin[];
  rules: PackagizerRule[];
  onOpenLanding?: () => void;
  onNotify?: (message: string) => void;
}

const TARGET_SPECS: Record<
  OsPlatform,
  {
    label: string;
    triple: string;
    packageFormat: string;
    buildCmd: string;
    uiBackend: string;
    notes: string;
  }
> = {
  windows: {
    label: 'Windows (x64)',
    triple: 'x86_64-pc-windows-msvc',
    packageFormat: 'blooddownloader.exe · Installeur MSI',
    buildCmd: 'cargo build --release --target x86_64-pc-windows-msvc',
    uiBackend: 'DirectX 12 / OpenGL via eframe (sous-système Win32 sans console)',
    notes:
      'Presse-papiers Win32 (arboard), anti-veille SetThreadExecutionState, associations .dlc/.crawljob et serveur MCP natif.',
  },
  linux: {
    label: 'Linux (x64)',
    triple: 'x86_64-unknown-linux-gnu',
    packageFormat: 'Binaire ELF statique · AppImage / .deb',
    buildCmd: 'cargo build --release --target x86_64-unknown-linux-gnu',
    uiBackend: 'Wayland & X11 natif via glow / wgpu (eframe)',
    notes:
      'Répertoires XDG, anti-veille D-Bus ScreenSaver.Inhibit, MIME .dlc/.crawljob/.meta4, 20 langues et connecteur MCP stdio.',
  },
  macos: {
    label: 'macOS (Apple Silicon)',
    triple: 'aarch64-apple-darwin',
    packageFormat: 'BloodDownloader.app · Archive .dmg',
    buildCmd: 'cargo build --release --target aarch64-apple-darwin',
    uiBackend: 'Metal natif (arm64 + universal2 possible avec x86_64-apple-darwin)',
    notes:
      'NSPasteboard natif, anti-veille IOPMAssertion/caffeinate, Info.plist CFBundleDocumentTypes et RAM < 35 Mo (sans JVM).',
  },
};

export const RustNativeView: React.FC<RustNativeViewProps> = ({
  t,
  hosters,
  rules,
  onOpenLanding,
  onNotify,
}) => {
  const files = useMemo(() => buildRustProjectFiles(hosters, rules), [hosters, rules]);
  const [selectedPath, setSelectedPath] = useState<string>(files[0].path);
  const [targetOs, setTargetOs] = useState<OsPlatform>('windows');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportingInstaller, setExportingInstaller] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];
  const osSpec = TARGET_SPECS[targetOs];

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPath(key);
      setTimeout(() => setCopiedPath(null), 2000);
    } catch {
      // Fallback ignored in headless environments
    }
  };

  const handleDownloadZip = async () => {
    setExporting(true);
    try {
      await downloadRustProjectZip(hosters, rules);
      onNotify?.('Projet Rust complet + installeur exportés');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadWindowsInstaller = async () => {
    setExportingInstaller(true);
    try {
      await downloadWindowsInstallerZip(RDOWNLOADER_VERSION);
      onNotify?.(`Installeur Windows v${RDOWNLOADER_VERSION} téléchargé`);
    } finally {
      setExportingInstaller(false);
    }
  };

  const handleDownloadIco = () => {
    const bytes = base64ToUint8Array(RDOWNLOADER_ICO_BASE64);
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'image/x-icon' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'blooddownloader.ico';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify?.('Icône Windows blooddownloader.ico téléchargée');
  };

  const handleDownloadSvgLogo = () => {
    const blob = new Blob([RDOWNLOADER_LOGO_SVG], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'blooddownloader-logo.svg';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="h-full overflow-auto bg-[#F8F6F4] dark:bg-[#09090D] p-5">
      <div className="max-w-6xl space-y-5">
        {/* Identity & Native Cross-Platform Packaging Header */}
        <section className="rd-surface rounded-xl p-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-20 h-20 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-900 shrink-0 flex items-center justify-center shadow-xs">
                {!imgFailed ? (
                  <img
                    src={APP_ICON_IMG}
                    alt="Icône native de bureau BloodDownloader"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <RDownloaderLogo size={64} />
                )}
              </div>

              <div className="min-w-0">
                <h2 className="text-[17px] font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                  {t.rustTitle}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
                  Alternative native à JDownloader sans JVM : interface GPU <code className="font-mono">eframe/egui</code>, moteur asynchrone <code className="font-mono">tokio</code> + <code className="font-mono">reqwest</code>, anti-veille natif, conteneurs <code className="font-mono">.dlc/.crawljob/.meta4</code>, serveur <strong className="text-slate-900 dark:text-slate-100">MCP intégré</strong>, <strong className="text-slate-900 dark:text-slate-100">20 langues</strong>, <strong className="text-slate-900 dark:text-slate-100">{hosters.length} hébergeurs</strong> et <strong className="text-slate-900 dark:text-slate-100">{rules.length} règles Packagizer</strong>.
                </p>
                <div className="flex flex-wrap items-center gap-3 mt-3">
                  <button
                    type="button"
                    onClick={handleDownloadZip}
                    disabled={exporting}
                    className="rd-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg disabled:opacity-60 whitespace-nowrap"
                  >
                    <FolderArchive className="w-4 h-4" />
                    {exporting ? '...' : t.rustDownloadZipBtn}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSvgLogo}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#171E2E] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] whitespace-nowrap transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t.rustDownloadSvgBtn}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 lg:border-l lg:border-slate-200/80 lg:dark:border-white/[0.08] lg:pl-6 shrink-0">
              <RDownloaderLogo size={44} />
              <div className="text-xs">
                <p className="font-semibold text-slate-900 dark:text-slate-100">Logo vectoriel inclus</p>
                <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400">assets/blooddownloader-logo.svg</p>
                <p className="text-slate-600 dark:text-slate-400 mt-0.5">Prêt pour .ico, .icns et .png</p>
              </div>
            </div>
          </div>

          {/* Target OS Switcher */}
          <div className="mt-5 pt-5 border-t border-slate-200/80 dark:border-white/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div
                role="tablist"
                aria-label="Cible de compilation native"
                className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#0E0F16] border border-slate-200/80 dark:border-white/[0.08]"
              >
                {(
                  [
                    ['windows', 'Windows x64', Monitor],
                    ['linux', 'Linux x64', Terminal],
                    ['macos', 'macOS Apple Silicon', Laptop],
                  ] as const
                ).map(([key, label, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={targetOs === key}
                    onClick={() => setTargetOs(key)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      targetOs === key
                        ? 'bg-white dark:bg-[#192030] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>
              <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                Cible : {osSpec.triple}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="md:col-span-2 bg-[#0B0F17] border border-slate-800 text-slate-100 rounded-lg p-3.5 flex items-center justify-between gap-3">
                <code className="font-mono text-xs overflow-x-auto whitespace-nowrap">
                  $ {osSpec.buildCmd}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy(osSpec.buildCmd, 'build-cmd')}
                  aria-label="Copier la commande cargo"
                  className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 shrink-0 transition-colors"
                >
                  {copiedPath === 'build-cmd' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
              <div className="text-xs space-y-1">
                <p className="font-medium text-slate-900 dark:text-slate-100">{osSpec.packageFormat}</p>
                <p className="text-slate-600 dark:text-slate-400">{osSpec.uiBackend}</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-2.5">{osSpec.notes}</p>
          </div>
        </section>

        {/* Fast & Lightweight Windows Installer Kit (Program Files + Classic Uninstaller + Embedded Logo) */}
        <section className="rd-surface rounded-xl p-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-[#C41930] shrink-0" />
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white tracking-tight">
                  Installeur Windows rapide &amp; léger (Program Files + Uninstaller classique)
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
                Installe BloodDownloader dans <code className="font-mono text-slate-900 dark:text-slate-200">C:\Program Files\BloodDownloader</code>, embarque l’icône multi-résolution <code className="font-mono">blooddownloader.ico</code> ({Math.round(RDOWNLOADER_ICO_BYTES / 1024)} Ko, 16–256 px), crée les raccourcis Bureau/Menu Démarrer, associe <code className="font-mono">.dlc/.crawljob/.meta4</code> et enregistre le désinstalleur dans <strong className="text-slate-900 dark:text-slate-100">Paramètres &gt; Applications</strong>.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleDownloadWindowsInstaller}
                  disabled={exportingInstaller}
                  className="rd-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg disabled:opacity-60 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  {exportingInstaller
                    ? 'Préparation…'
                    : `Télécharger l’installeur Windows (v${RDOWNLOADER_VERSION})`}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadIco}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#171E2E] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] whitespace-nowrap transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Icône Windows (.ico)
                </button>
                {onOpenLanding && (
                  <button
                    type="button"
                    onClick={onOpenLanding}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#171E2E] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] whitespace-nowrap transition-colors"
                  >
                    <PanelTop className="w-3.5 h-3.5" />
                    Prévisualiser GitHub Pages
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs lg:border-l lg:border-slate-200/80 lg:dark:border-white/[0.08] lg:pl-6 shrink-0">
              <div>
                <p className="text-slate-500 dark:text-slate-400">Dossier cible</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  Program Files\BloodDownloader
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Désinstalleur</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  Uninstall.exe + HKLM
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Empaquetage</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  NSIS LZMA + Setup.cmd
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Icône embarquée</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  blooddownloader.ico (6 tailles)
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Rust Workspace File Explorer */}
        <section className="rd-surface rounded-xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[500px]">
            {/* File Tree */}
            <nav
              aria-label="Fichiers du projet Rust BloodDownloader"
              className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200/80 dark:border-white/[0.08] bg-[#F4F1EE] dark:bg-[#0E0F16] p-3 space-y-1 max-h-[620px] overflow-y-auto"
            >
              <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Arborescence Cargo ({files.length} fichiers)
              </p>
              {files.map((file) => {
                const isActive = file.path === activeFile.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex items-start gap-2 ${
                      isActive
                        ? 'bg-white dark:bg-[#192030] text-slate-900 dark:text-slate-100 font-semibold ring-1 ring-inset ring-slate-200 dark:ring-white/10 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <FileCode2
                      className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                        isActive ? 'text-[#C41930]' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    />
                    <span className="font-mono truncate">{file.path}</span>
                  </button>
                );
              })}
            </nav>

            {/* Code Viewer */}
            <div className="lg:col-span-8 xl:col-span-9 flex flex-col min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#11121A]">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {activeFile.path}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    {activeFile.summary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(activeFile.content, activeFile.path)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] whitespace-nowrap shrink-0 transition-colors"
                >
                  {copiedPath === activeFile.path ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      Copié
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copier le fichier
                    </>
                  )}
                </button>
              </div>
              <pre className="flex-1 p-4 overflow-auto bg-[#0B0F17] text-slate-200 font-mono text-xs leading-relaxed max-h-[568px]">
                <code>{activeFile.content}</code>
              </pre>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
