import React, { useState } from 'react';
import {
  RDOWNLOADER_BRAND_CHARTER,
  RDOWNLOADER_VERSION,
  downloadGitHubPagesZip,
  downloadWindowsInstallerZip,
} from '../core/installerBuilder';
import { RDownloaderLogo } from './RDownloaderLogo';

const BASE_URL = import.meta.env?.BASE_URL ?? '/';
const HERO_CHROME_DISC_URL = `${BASE_URL}src/assets/images/rdownloader_hero_chrome_disc_1798005708605.jpg`;
const DOCS_PREVIEW_URL = `${BASE_URL}docs/index.html`;

interface LandingPageViewProps {
  onNotify: (message: string) => void;
}

export const LandingPageView: React.FC<LandingPageViewProps> = ({ onNotify }) => {
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const [imgFailed, setImgFailed] = useState(false);
  const [downloadingInstaller, setDownloadingInstaller] = useState(false);
  const [exportingPages, setExportingPages] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const installCommand = 'powershell -ExecutionPolicy Bypass -File .\\RDownloader-Setup.ps1';

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    setTilt({ rx: ny * -4.5, ry: nx * 6 });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  const handleDownloadInstaller = async () => {
    setDownloadingInstaller(true);
    try {
      await downloadWindowsInstallerZip(RDOWNLOADER_VERSION);
      onNotify(`Installeur Windows v${RDOWNLOADER_VERSION} téléchargé`);
    } finally {
      setDownloadingInstaller(false);
    }
  };

  const handleExportGitHubPages = async () => {
    setExportingPages(true);
    try {
      await downloadGitHubPagesZip(HERO_CHROME_DISC_URL, RDOWNLOADER_VERSION);
      onNotify('Archive GitHub Pages (docs/ + workflows) exportée');
    } finally {
      setExportingPages(false);
    }
  };

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(installCommand);
      setCopiedCmd(true);
      onNotify('Commande PowerShell copiée');
      setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // ignore in headless
    }
  };

  const charterSwatches = [
    RDOWNLOADER_BRAND_CHARTER.logoAccent,
    ...RDOWNLOADER_BRAND_CHARTER.oppositePair,
  ];

  return (
    <div
      className="h-full overflow-y-auto overflow-x-hidden bg-[#f1f2f3] text-[#111111] selection:bg-[#111111] selection:text-white"
      style={{
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
        lineHeight: 1.25,
      }}
    >
      {/* HERO RENDER STAGE — Pure Desktop.fm single-screen composition */}
      <section
        aria-label="Hero RDownloader GitHub Pages"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="min-h-full w-full bg-[#f1f2f3] flex flex-col items-center justify-center px-[20px] py-[30px]"
      >
        {/* Full-bleed centered 3D Chrome Disc Stage */}
        <div
          className="w-full max-w-[820px] h-[min(52vh,440px)] flex items-center justify-center relative"
          style={{ perspective: '1100px' }}
        >
          {!imgFailed ? (
            <img
              src={HERO_CHROME_DISC_URL}
              alt="Disque optique chromé RDownloader avec faisceaux laser orange Rust, reflets bleu cobalt et ambre doré"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-contain select-none pointer-events-none transition-transform duration-200 ease-out"
              style={{
                transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
                WebkitMaskImage:
                  'radial-gradient(ellipse 62% 70% at 50% 50%, #000 66%, transparent 98%)',
                maskImage:
                  'radial-gradient(ellipse 62% 70% at 50% 50%, #000 66%, transparent 98%)',
              }}
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-3">
              <RDownloaderLogo size={96} />
            </div>
          )}
        </div>

        {/* Single Elevated macOS App Window Card (25px radius, 10px padding, 1 Carbon Black CTA) */}
        <div
          className="mt-[30px] w-[248px] bg-[#ffffff] rounded-[25px] p-[10px] flex flex-col"
          style={{
            boxShadow: '0 1px 3px rgba(17,17,17,0.08), 0 4px 12px rgba(17,17,17,0.06)',
          }}
        >
          {/* Title Bar with Traffic Light Dots & 2px Pale Stone Hairline Divider */}
          <div className="flex items-center justify-between px-[8px] pt-[4px] pb-[10px] border-b-2 border-[#dddddd]">
            <div className="inline-flex items-center gap-[5px]" aria-hidden="true">
              <span className="w-[6px] h-[6px] rounded-[1.5px] bg-[#b4b4b4] inline-block" />
              <span className="w-[6px] h-[6px] rounded-[1.5px] bg-[#2d2d2d] inline-block" />
              <span className="w-[6px] h-[6px] rounded-[1.5px] bg-[#2d2d2d] inline-block" />
            </div>
            <span
              className="text-[12px] font-extrabold text-[#2d2d2d] leading-[1.25] tabular-nums"
              style={{ fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace" }}
            >
              v{RDOWNLOADER_VERSION}
            </span>
          </div>

          {/* Window Body: Brand Wordmark + Single Carbon Black Lozenge CTA */}
          <div className="pt-[18px] pb-[10px] px-[10px] flex flex-col items-center gap-[16px]">
            <div className="inline-flex items-center justify-center gap-[8px]">
              <RDownloaderLogo size={26} className="shrink-0" />
              <h2
                className="text-[28px] font-extrabold text-[#111111] leading-[1.25] whitespace-nowrap"
                style={{ letterSpacing: '-0.036em' }}
              >
                RDownloader
              </h2>
            </div>

            <button
              type="button"
              onClick={handleDownloadInstaller}
              disabled={downloadingInstaller}
              className="inline-flex items-center justify-center gap-[5px] bg-[#111111] text-[#ffffff] text-[12px] font-extrabold leading-[1.25] px-[20px] py-[10px] rounded-[20px] whitespace-nowrap cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-[#EA580C] focus-visible:outline-offset-2 disabled:opacity-60"
            >
              <span>{downloadingInstaller ? 'Préparation…' : 'Installer · Win x64'}</span>
              <span className="text-[12px] font-extrabold leading-none ms-[2px]" aria-hidden="true">
                ›
              </span>
            </button>
          </div>
        </div>

        {/* Quiet Stamped Technical Cue */}
        <div
          className="mt-[20px] flex flex-wrap items-center justify-center gap-[8px] text-[12px] font-extrabold text-[#2d2d2d]"
          style={{ fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace" }}
        >
          <span>Rust natif</span>
          <span aria-hidden="true">·</span>
          <span>Program Files</span>
          <span aria-hidden="true">·</span>
          <a href="#rd-ghpages-spec" className="text-[#2d2d2d] hover:text-[#111111] underline-offset-4 hover:underline">
            Spécifications
          </a>
        </div>
      </section>

      {/* BELOW-THE-FOLD ARCHITECTURAL SPECIFICATION & BRAND CHARTER */}
      <section
        id="rd-ghpages-spec"
        aria-label="Spécifications installeur et déploiement GitHub Pages"
        className="w-full border-t-2 border-[#dddddd] px-[20px] py-[56px] bg-[#f1f2f3]"
      >
        <div className="max-w-[920px] mx-auto space-y-[44px]">
          {/* Section 1: Fast & Lightweight Windows Installer */}
          <div className="space-y-[24px]">
            <div className="flex flex-wrap items-baseline justify-between gap-[12px] pb-[14px] border-b-2 border-[#dddddd]">
              <h3
                className="text-[28px] font-extrabold text-[#111111] leading-[1.25]"
                style={{ letterSpacing: '-0.036em' }}
              >
                Installeur rapide &amp; léger
              </h3>
              <span
                className="text-[12px] font-extrabold text-[#2d2d2d]"
                style={{ fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace" }}
              >
                NSIS LZMA · x86_64 · 0 JVM
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-[30px]">
              <article className="space-y-[8px]">
                <p
                  className="text-[12px] font-extrabold text-[#2d2d2d]"
                  style={{ fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace" }}
                >
                  01 · INSTALLATION
                </p>
                <h4
                  className="text-[18px] font-extrabold text-[#111111] leading-[1.25]"
                  style={{ letterSpacing: '-0.016em' }}
                >
                  Program Files\RDownloader
                </h4>
                <p className="text-[14px] font-medium text-[#2d2d2d] leading-[1.45]">
                  Déploiement propre dans Program Files avec icône native multi-résolution (16–256 px), raccourcis Bureau et Menu Démarrer.
                </p>
              </article>

              <article className="space-y-[8px]">
                <p
                  className="text-[12px] font-extrabold text-[#2d2d2d]"
                  style={{ fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace" }}
                >
                  02 · DÉSINSTALLEUR CLASSIQUE
                </p>
                <h4
                  className="text-[18px] font-extrabold text-[#111111] leading-[1.25]"
                  style={{ letterSpacing: '-0.016em' }}
                >
                  Applications Windows
                </h4>
                <p className="text-[14px] font-medium text-[#2d2d2d] leading-[1.45]">
                  Enregistrement complet dans Paramètres &gt; Applications et le Panneau de configuration avec Uninstall.exe et suppression propre du registre.
                </p>
              </article>

              <article className="space-y-[8px]">
                <p
                  className="text-[12px] font-extrabold text-[#2d2d2d]"
                  style={{ fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace" }}
                >
                  03 · CONTENEURS &amp; MCP
                </p>
                <h4
                  className="text-[18px] font-extrabold text-[#111111] leading-[1.25]"
                  style={{ letterSpacing: '-0.016em' }}
                >
                  .dlc · .crawljob · .meta4
                </h4>
                <p className="text-[14px] font-medium text-[#2d2d2d] leading-[1.45]">
                  Associations natives JDownloader, anti-veille système, 149 hébergeurs, 20 langues et connecteur MCP stdio intégré.
                </p>
              </article>
            </div>

            {/* PowerShell One-Liner + GitHub Pages Export Bar */}
            <div
              className="bg-[#ffffff] rounded-[13px] p-[14px] flex flex-wrap items-center justify-between gap-[12px]"
              style={{
                boxShadow: '0 1px 3px rgba(17,17,17,0.08), 0 4px 12px rgba(17,17,17,0.06)',
              }}
            >
              <code
                className="text-[12px] font-extrabold text-[#111111] overflow-x-auto whitespace-nowrap"
                style={{ fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace" }}
              >
                {installCommand}
              </code>
              <div className="flex flex-wrap items-center gap-[8px]">
                <button
                  type="button"
                  onClick={handleCopyCommand}
                  className="px-[12px] py-[8px] rounded-[1.5px] bg-[#f1f2f3] hover:bg-[#dddddd] text-[#111111] text-[12px] font-extrabold transition-colors whitespace-nowrap"
                >
                  {copiedCmd ? 'Copié' : 'Copier'}
                </button>
                <button
                  type="button"
                  onClick={handleExportGitHubPages}
                  disabled={exportingPages}
                  className="px-[14px] py-[8px] rounded-[1.5px] bg-[#111111] text-[#ffffff] text-[12px] font-extrabold transition-opacity hover:opacity-90 whitespace-nowrap disabled:opacity-60"
                >
                  {exportingPages ? 'Export…' : 'Exporter GitHub Pages (docs/ ZIP)'}
                </button>
                <a
                  href={DOCS_PREVIEW_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-[12px] py-[8px] rounded-[1.5px] bg-[#f1f2f3] hover:bg-[#dddddd] text-[#111111] text-[12px] font-extrabold transition-colors whitespace-nowrap"
                >
                  Ouvrir docs/index.html ›
                </a>
              </div>
            </div>
          </div>

          {/* Section 2: Logo-Derived Chromatic Charter (Accent + 2 Opposite Poles 180°) */}
          <div className="space-y-[20px]">
            <div className="flex flex-wrap items-baseline justify-between gap-[12px] pb-[14px] border-b-2 border-[#dddddd]">
              <h3
                className="text-[28px] font-extrabold text-[#111111] leading-[1.25]"
                style={{ letterSpacing: '-0.036em' }}
              >
                Charte dérivée du logo
              </h3>
              <span
                className="text-[12px] font-extrabold text-[#2d2d2d]"
                style={{ fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace" }}
              >
                ACCENT 21° · POLARITÉ 224° ↔ 44° (180°)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-[20px]">
              {charterSwatches.map((swatch) => (
                <div
                  key={swatch.id}
                  className="bg-[#ffffff] rounded-[13px] p-[16px] flex flex-col gap-[10px]"
                  style={{
                    boxShadow: '0 1px 3px rgba(17,17,17,0.08), 0 4px 12px rgba(17,17,17,0.06)',
                  }}
                >
                  <div
                    className="h-[10px] w-full rounded-[1.5px]"
                    style={{ backgroundColor: swatch.hex }}
                  />
                  <div className="flex items-baseline justify-between gap-[8px]">
                    <span
                      className="text-[16px] font-extrabold text-[#111111]"
                      style={{ letterSpacing: '-0.016em' }}
                    >
                      {swatch.name}
                    </span>
                    <span
                      className="text-[12px] font-extrabold text-[#2d2d2d]"
                      style={{ fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace" }}
                    >
                      {swatch.hex}
                    </span>
                  </div>
                  <p className="text-[12px] font-medium text-[#2d2d2d] leading-[1.35]">
                    {swatch.role}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <footer className="pt-[20px] border-t-2 border-[#dddddd] flex flex-wrap items-center justify-between gap-[12px] text-[12px] font-bold text-[#2d2d2d]">
            <span>RDownloader v{RDOWNLOADER_VERSION} · Windows / Linux / macOS</span>
            <span>Dossier prêt : /docs + .github/workflows/deploy-pages.yml</span>
          </footer>
        </div>
      </section>
    </div>
  );
};
