import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGitHubActionsPagesYml,
  buildGitHubActionsReleaseYml,
  buildGitHubPagesHtml,
  buildNsisInstallerScript,
  buildWindowsPowerShellInstaller,
  base64ToUint8Array,
} from './installerBuilder';
import { BLOODDOWNLOADER_ICO_BASE64 } from './installerIconData';

test('NSIS installer targets Program Files, bundles GUI + CLI .exe, embeds logo .ico, and writes classic Windows uninstaller', () => {
  const nsi = buildNsisInstallerScript('2.2.0');
  assert.ok(nsi.includes('$PROGRAMFILES64\\${APP_NAME}'));
  assert.ok(nsi.includes('!define APP_NAME "BloodDownloader"'));
  assert.ok(nsi.includes('!define APP_EXE "BloodDownloader.exe"'));
  assert.ok(nsi.includes('!define APP_CLI "blooddownloader-cli.exe"'));
  assert.ok(nsi.includes('!define MUI_ICON "${APP_ICON}"'));
  assert.ok(nsi.includes('!define MUI_UNICON "${APP_ICON}"'));
  assert.ok(nsi.includes('WriteUninstaller "$INSTDIR\\Uninstall.exe"'));
  assert.ok(nsi.includes('Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\BloodDownloader'));
  assert.ok(nsi.includes('DisplayIcon'));
  assert.ok(nsi.includes('.dlc'));
  assert.ok(nsi.includes('.crawljob'));
  assert.ok(nsi.includes('Section "Uninstall"'));
});

test('PowerShell installer supports Program Files installation, logo icon, and classic uninstall', () => {
  const ps1 = buildWindowsPowerShellInstaller('2.2.0');
  assert.ok(ps1.includes('$env:ProgramFiles'));
  assert.ok(ps1.includes('blooddownloader.ico'));
  assert.ok(ps1.includes('Uninstall.cmd'));
  assert.ok(ps1.includes('Microsoft\\Windows\\CurrentVersion\\Uninstall'));
  assert.ok(ps1.includes('[switch]$Uninstall'));
  assert.ok(ps1.includes('https://t12lve.github.io/Rdownloader/app/'));
  assert.ok(!ps1.includes('https://rdownloader.app'));
});

test('Generated Windows .ico binary has valid ICO header signature', () => {
  const bytes = base64ToUint8Array(BLOODDOWNLOADER_ICO_BASE64);
  assert.ok(bytes.length > 1000);
  // ICO header: reserved=0,0 type=1,0 count>=4
  assert.equal(bytes[0], 0);
  assert.equal(bytes[1], 0);
  assert.equal(bytes[2], 1);
  assert.equal(bytes[3], 0);
  assert.ok(bytes[4] >= 4);
});

test('GitHub Pages HTML presents BloodDownloader Dracula crimson design, Nano Banana visuals, and direct multi-OS installers', () => {
  const html = buildGitHubPagesHtml('2.2.0');
  // Core branding, dark color-scheme & Nano Banana art
  assert.ok(html.includes('BloodDownloader'));
  assert.ok(html.includes('<meta name="color-scheme" content="dark" />'));
  assert.ok(html.includes('./blooddownloader-icon.webp'));
  assert.ok(html.includes('./hero-splash.webp'));
  assert.ok(html.includes('./cta-ribbon.webp'));
  assert.ok(html.includes('Téléchargez à pleine vitesse'));
  assert.ok(html.includes('./app-preview.png'));
  assert.ok(html.includes('./app-preview.webp'));
  assert.ok(html.includes('fetchpriority="high"'));
  assert.ok(html.includes('width="1440"'));
  assert.ok(html.includes('height="860"'));
  // Real features, comparison & direct multi-OS installers (.exe, .deb, .dmg)
  assert.ok(html.includes('149 hébergeurs'));
  assert.ok(html.includes('JDownloader 2'));
  assert.ok(html.includes('blooddownloader --mcp'));
  assert.ok(html.includes('role="tablist"'));
  assert.ok(html.includes('hidden="until-found"'));
  assert.ok(html.includes('BloodDownloader-Setup-x64.exe'));
  assert.ok(html.includes('BloodDownloader-windows-x64-portable.zip'));
  assert.ok(html.includes('BloodDownloader-linux-x64.deb'));
  assert.ok(html.includes('BloodDownloader-linux-x64.tar.gz'));
  assert.ok(html.includes('BloodDownloader-macos-arm64.dmg'));
  assert.ok(html.includes('BloodDownloader-macos-x64.dmg'));
  assert.ok(html.includes('./app/'));
  // Zero obsolete slop
  assert.ok(!html.includes('Charte dérivée'));
  assert.ok(!html.includes('hero-disc.jpg'));
  assert.ok(!html.includes('POLARITÉ'));
});

test('GitHub Actions workflows build all OS installers reliably on ubuntu-latest without macos-latest or deprecated Node 20 actions', () => {
  const releaseYml = buildGitHubActionsReleaseYml();
  const pagesYml = buildGitHubActionsPagesYml();

  assert.ok(!releaseYml.includes('macos-latest'), 'Release workflow must not block on fragile macos-latest runner');
  assert.ok(!releaseYml.includes('@v4'), 'Release workflow must use Node 24-compatible action versions');
  assert.ok(releaseYml.includes('actions/checkout@v7'));
  assert.ok(releaseYml.includes('actions/setup-go@v6'));
  assert.ok(releaseYml.includes('actions/upload-artifact@v7'));
  assert.ok(releaseYml.includes('actions/download-artifact@v8'));
  assert.ok(releaseYml.includes('scripts/build-installers.sh'));
  assert.ok(releaseYml.includes('BloodDownloader-Setup-x64.exe'));
  assert.ok(releaseYml.includes('BloodDownloader-linux-x64.deb'));
  assert.ok(releaseYml.includes('BloodDownloader-macos-arm64.dmg'));
  assert.ok(releaseYml.includes('BloodDownloader-macos-x64.dmg'));
  assert.ok(releaseYml.includes('if: always()'));

  assert.ok(!pagesYml.includes('@v4'), 'Pages workflow must use Node 24-compatible action versions');
  assert.ok(pagesYml.includes('actions/checkout@v7'));
  assert.ok(pagesYml.includes('actions/configure-pages@v6'));
  assert.ok(pagesYml.includes('--base=./'));
  assert.ok(pagesYml.includes('enablement: true'));
});
