import test from 'node:test';
import assert from 'node:assert/strict';
import {
  exportPackagesToCrawljob,
  exportPackagesToDlc,
  exportPackagesToMeta4,
  generateOsAssociationFile,
  parseJDownloaderContainer,
  SAMPLE_CRAWLJOB_CONTENT,
  SAMPLE_META4_CONTENT,
} from './jdContainers';
import { INITIAL_DOWNLOAD_PACKAGES } from './seedData';

test('parseJDownloaderContainer parses .crawljob files with metadata and URLs', () => {
  const res = parseJDownloaderContainer('cinema_pack.crawljob', SAMPLE_CRAWLJOB_CONTENT);
  assert.equal(res.format, 'crawljob');
  assert.equal(res.packageName, 'Cinema LUTs Pack 4K (CrawlJob)');
  assert.equal(res.priority, 'high');
  assert.equal(res.autoExtract, true);
  assert.equal(res.autoStart, true);
  assert.equal(res.extractedUrls.length, 4);
  assert.ok(res.extractedUrls[0].includes('1fichier.com'));
});

test('parseJDownloaderContainer parses .meta4 XML descriptors with multi-mirror URLs', () => {
  const res = parseJDownloaderContainer('fedora.meta4', SAMPLE_META4_CONTENT);
  assert.equal(res.format, 'meta4');
  assert.equal(res.packageName, 'fedora-workstation-42-x86_64');
  assert.equal(res.extractedUrls.length, 2);
  assert.ok(res.extractedUrls[1].includes('archive.org'));
});

test('exportPackagesToDlc and parseJDownloaderContainer round-trip .dlc containers cleanly', () => {
  const dlc = exportPackagesToDlc([INITIAL_DOWNLOAD_PACKAGES[0]]);
  const parsed = parseJDownloaderContainer('ubuntu.dlc', dlc);
  assert.equal(parsed.format, 'dlc');
  assert.equal(parsed.packageName, INITIAL_DOWNLOAD_PACKAGES[0].name);
  assert.ok(parsed.extractedUrls.length >= 2);
});

test('exportPackagesToCrawljob and exportPackagesToMeta4 produce valid JDownloader files', () => {
  const crawljob = exportPackagesToCrawljob([INITIAL_DOWNLOAD_PACKAGES[0]]);
  assert.ok(crawljob.includes('packageName=Ubuntu 26.04 LTS Desktop'));
  assert.ok(crawljob.includes('priority=HIGH'));

  const meta4 = exportPackagesToMeta4([INITIAL_DOWNLOAD_PACKAGES[0]]);
  assert.ok(meta4.includes('urn:ietf:params:xml:ns:metalink'));
  assert.ok(meta4.includes('ubuntu-26.04-desktop-amd64.iso'));
});

test('generateOsAssociationFile produces platform-specific association artifacts for Windows, Linux, and macOS', () => {
  const win = generateOsAssociationFile('windows', ['.dlc', '.crawljob']);
  assert.ok(win.filename.endsWith('.reg'));
  assert.ok(win.content.includes('Software\\Classes\\.dlc'));
  assert.ok(win.content.includes('--open-container'));

  const mac = generateOsAssociationFile('macos', ['.dlc', '.meta4']);
  assert.ok(mac.filename.endsWith('.xml'));
  assert.ok(mac.content.includes('CFBundleDocumentTypes'));
  assert.ok(mac.content.includes('<string>dlc</string>'));

  const linux = generateOsAssociationFile('linux', ['.dlc', '.rsdf', '.crawljob']);
  assert.ok(linux.filename.endsWith('.sh'));
  assert.ok(linux.content.includes('xdg-mime default blooddownloader.desktop'));
  assert.ok(linux.content.includes('application/x-jdownloader-dlc'));
});
