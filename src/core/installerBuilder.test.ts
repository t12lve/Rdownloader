import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RDOWNLOADER_BRAND_CHARTER,
  buildGitHubPagesHtml,
  buildNsisInstallerScript,
  buildWindowsPowerShellInstaller,
  base64ToUint8Array,
} from './installerBuilder';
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
});

test('Brand color charter pairs logo accent (#EA580C) with 2 strictly opposite colors (180° apart)', () => {
  assert.equal(RDOWNLOADER_BRAND_CHARTER.logoAccent.hex, '#EA580C');
  const [poleA, poleB] = RDOWNLOADER_BRAND_CHARTER.oppositePair;
  assert.ok(poleA.hueDeg !== null && poleB.hueDeg !== null);
  assert.equal(Math.abs(poleA.hueDeg - poleB.hueDeg), 180);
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

test('GitHub Pages HTML adheres to Desktop.fm tokens and RDownloader brand charter', () => {
  const html = buildGitHubPagesHtml('1.0.0');
  assert.ok(html.includes('#f1f2f3'));
  assert.ok(html.includes('#111111'));
  assert.ok(html.includes('#ffffff'));
  assert.ok(html.includes('25px'));
  assert.ok(html.includes('20px'));
  assert.ok(html.includes('-0.036em'));
  assert.ok(html.includes('#ea580c'));
  assert.ok(html.includes('#1d4ed8'));
  assert.ok(html.includes('#d99b06'));
  assert.ok(html.includes('RDownloader-Setup-Windows.zip'));
  assert.ok(html.includes('./hero-disc.jpg'));
});
