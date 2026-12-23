import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGitHubPagesHtml,
  buildNsisInstallerScript,
  buildWindowsPowerShellInstaller,
  base64ToUint8Array,
} from './installerBuilder';
import { BUILTIN_HOSTER_PLUGINS } from './hosterRegistry';
import { DEFAULT_PACKAGIZER_RULES } from './seedData';
import { buildRustProjectFiles } from '../rustExport/rustProjectFiles';
import { RDOWNLOADER_ICO_BASE64 } from './installerIconData';

test('NSIS installer targets Program Files, embeds logo .ico, and writes classic Windows uninstaller', () => {
  const nsi = buildNsisInstallerScript('1.0.0');
  assert.ok(nsi.includes('$PROGRAMFILES64\\${APP_NAME}'));
  assert.ok(nsi.includes('!define MUI_ICON "${APP_ICON}"'));
  assert.ok(nsi.includes('!define MUI_UNICON "${APP_ICON}"'));
  assert.ok(nsi.includes('WriteUninstaller "$INSTDIR\\Uninstall.exe"'));
  assert.ok(nsi.includes('Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\RDownloader'));
  assert.ok(nsi.includes('DisplayIcon'));
  assert.ok(nsi.includes('.dlc'));
  assert.ok(nsi.includes('.crawljob'));
  assert.ok(nsi.includes('Section "Uninstall"'));
});

test('PowerShell installer supports Program Files installation, logo icon, and classic uninstall', () => {
  const ps1 = buildWindowsPowerShellInstaller('1.0.0');
  assert.ok(ps1.includes('$env:ProgramFiles'));
  assert.ok(ps1.includes('rdownloader.ico'));
  assert.ok(ps1.includes('Uninstall.cmd'));
  assert.ok(ps1.includes('Microsoft\\Windows\\CurrentVersion\\Uninstall'));
  assert.ok(ps1.includes('[switch]$Uninstall'));
  assert.ok(ps1.includes('https://t12lve.github.io/Rdownloader/app/'));
  assert.ok(!ps1.includes('https://rdownloader.app'));
});

test('Generated Windows .ico binary has valid ICO header signature', () => {
  const bytes = base64ToUint8Array(RDOWNLOADER_ICO_BASE64);
  assert.ok(bytes.length > 1000);
  // ICO header: reserved=0,0 type=1,0 count>=4
  assert.equal(bytes[0], 0);
  assert.equal(bytes[1], 0);
  assert.equal(bytes[2], 1);
  assert.equal(bytes[3], 0);
  assert.ok(bytes[4] >= 4);
});

test('GitHub Pages HTML presents real RDownloader product features, preview screenshot, and zero brand-charter slop', () => {
  const html = buildGitHubPagesHtml('1.0.0');
  // Core product messaging & real interface preview
  assert.ok(html.includes('Téléchargez à plein débit'));
  assert.ok(html.includes('./app-preview.png'));
  assert.ok(html.includes('./app-preview.webp'));
  assert.ok(html.includes('fetchpriority="high"'));
  assert.ok(html.includes('width="1440"'));
  assert.ok(html.includes('height="860"'));
  // Real features, comparison & multi-OS downloads
  assert.ok(html.includes('149 hébergeurs'));
  assert.ok(html.includes('JDownloader 2'));
  assert.ok(html.includes('rdownloader --mcp'));
  assert.ok(html.includes('role="tablist"'));
  assert.ok(html.includes('hidden="until-found"'));
  assert.ok(html.includes('RDownloader-Setup-Windows.zip'));
  assert.ok(html.includes('https://t12lve.github.io/Rdownloader/'));
  assert.ok(html.includes('./app/'));
  // Zero obsolete slop
  assert.ok(!html.includes('Charte dérivée'));
  assert.ok(!html.includes('hero-disc.jpg'));
  assert.ok(!html.includes('POLARITÉ'));
});

test('Exported Rust project includes all module declarations and Rust 2024 safe FFI syntax', () => {
  const files = buildRustProjectFiles(BUILTIN_HOSTER_PLUGINS, DEFAULT_PACKAGIZER_RULES);
  const paths = new Set(files.map((f) => f.path));
  for (const required of [
    'Cargo.toml',
    'build.rs',
    'src/main.rs',
    'src/engine/mod.rs',
    'src/linkgrabber/mod.rs',
    'src/mcp/mod.rs',
    'src/plugins/mod.rs',
    'src/ui/mod.rs',
    'assets/hosters_registry.json',
    'assets/packagizer_rules.json',
    'assets/locales.json',
  ]) {
    assert.ok(paths.has(required), `Missing required Rust project file: ${required}`);
  }
  const powerRs = files.find((f) => f.path === 'src/engine/power.rs')!;
  assert.ok(powerRs.content.includes('unsafe extern "system"'));
  const mcpRs = files.find((f) => f.path === 'src/mcp/server.rs')!;
  assert.ok(mcpRs.content.includes('"rdownloader_test_packagizer" =>'));
});
