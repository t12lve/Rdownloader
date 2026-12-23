import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeSmartLinks,
  cleanTrackingParams,
  convertStagedPackagesToDownloads,
  detectArchivePart,
  extractRawUrls,
} from './smartLinks';
import { BUILTIN_HOSTER_PLUGINS, parseImportedHosters } from './hosterRegistry';
import { DEFAULT_PACKAGIZER_RULES, DEFAULT_SETTINGS, SAMPLE_LINK_BATCHES } from './seedData';

test('extractRawUrls extracts clean URLs from noisy forum text', () => {
  const urls = extractRawUrls(
    'Télécharge ici: (https://github.com/org/app/releases/download/v1.0/app.zip), puis https://1fichier.com/?id=99&filename=test.rar.'
  );
  assert.equal(urls.length, 2);
  assert.equal(urls[0], 'https://github.com/org/app/releases/download/v1.0/app.zip');
  assert.equal(urls[1], 'https://1fichier.com/?id=99&filename=test.rar');
});

test('cleanTrackingParams removes utm and fbclid parameters while keeping filename', () => {
  const { cleanedUrl, strippedCount } = cleanTrackingParams(
    'https://1fichier.com/?id=abc&filename=pack.part1.rar&utm_source=forum&fbclid=12345'
  );
  assert.equal(strippedCount, 2);
  assert.ok(!cleanedUrl.includes('utm_source'));
  assert.ok(!cleanedUrl.includes('fbclid'));
  assert.ok(cleanedUrl.includes('filename=pack.part1.rar'));
});

test('detectArchivePart groups multi-part rar and 7z volumes accurately', () => {
  const rar = detectArchivePart('OpenMovie_4K.part02.rar');
  assert.equal(rar.isArchivePart, true);
  assert.equal(rar.groupKey, 'OpenMovie 4K');
  assert.equal(rar.partNumber, 2);

  const split7z = detectArchivePart('Backup_2026.7z.003');
  assert.equal(split7z.isArchivePart, true);
  assert.equal(split7z.groupKey, 'Backup 2026');
  assert.equal(split7z.partNumber, 3);
});

test('BUILTIN_HOSTER_PLUGINS imports 120+ multi-category JDownloader hosters', () => {
  assert.ok(BUILTIN_HOSTER_PLUGINS.length >= 120);
  const ids = new Set(BUILTIN_HOSTER_PLUGINS.map((p) => p.id));
  for (const expected of [
    '1fichier',
    'rapidgator',
    'mega',
    'gofile',
    'pixeldrain',
    'realdebrid',
    'alldebrid',
    'gdrive',
    'youtube',
    'huggingface',
    'filecrypt',
  ]) {
    assert.ok(ids.has(expected), `Expected hoster ${expected} to be imported`);
  }
});

test('parseImportedHosters imports domains, URLs, and JDownloader .java plugin names without duplicates', () => {
  const input = `
    mycustomhost.io
    https://files.fastvault.net/dl/123
    SuperShareCom.java
    1fichier.com
  `;
  const { added, skippedCount } = parseImportedHosters(input, BUILTIN_HOSTER_PLUGINS);
  assert.equal(added.length, 3);
  assert.equal(skippedCount, 1);
  assert.equal(added[0].domains[0], 'mycustomhost.io');
  assert.equal(added[1].domains[0], 'files.fastvault.net');
  assert.equal(added[2].domains[0], 'supershare.com');
});

test('analyzeSmartLinks deduplicates, merges failover mirrors, ignores NFOs, and groups archive parts', () => {
  const sample = SAMPLE_LINK_BATCHES[0].content;
  const report = analyzeSmartLinks(sample, DEFAULT_PACKAGIZER_RULES, DEFAULT_SETTINGS);

  assert.equal(report.rawUrlCount, 8);
  assert.equal(report.exactDuplicatesRemoved, 1);
  assert.equal(report.mirrorsMerged, 3);
  assert.equal(report.ignoredByRulesCount, 1);
  assert.equal(report.uniqueFilesCount, 3);
  assert.equal(report.packages.length, 1);

  const pkg = report.packages[0];
  assert.equal(pkg.name, 'OpenMovie 4K Master');
  assert.equal(pkg.autoExtract, true);
  assert.equal(pkg.items.length, 3);
  assert.equal(pkg.items[0].archivePartNumber, 1);
  assert.equal(pkg.items[2].archivePartNumber, 3);
  assert.equal(pkg.items[0].mirrors.length, 2);
  assert.equal(pkg.items[0].availability, 'mirror_ready');
  assert.ok(pkg.destinationDir.includes('Archives'));
});

test('analyzeSmartLinks routes ISO and GGUF files using Packagizer rules', () => {
  const input = `
    https://releases.ubuntu.com/26.04/ubuntu-server.iso
    https://huggingface.co/org/model/resolve/main/model-q4.gguf
  `;
  const report = analyzeSmartLinks(input, DEFAULT_PACKAGIZER_RULES, DEFAULT_SETTINGS);
  assert.equal(report.packages.length, 2);

  const isoPkg = report.packages.find((p) => p.items[0].filename.endsWith('.iso'))!;
  assert.equal(isoPkg.priority, 'high');
  assert.ok(isoPkg.destinationDir.includes('Systèmes'));
  assert.equal(isoPkg.items[0].verifyChecksum, true);

  const aiPkg = report.packages.find((p) => p.items[0].filename.endsWith('.gguf'))!;
  assert.ok(aiPkg.destinationDir.includes('Modèles_IA'));
});

test('convertStagedPackagesToDownloads converts only selected items', () => {
  const report = analyzeSmartLinks(SAMPLE_LINK_BATCHES[0].content, DEFAULT_PACKAGIZER_RULES, DEFAULT_SETTINGS);
  report.packages[0].items[2].selected = false;

  const downloads = convertStagedPackagesToDownloads(report.packages, 8, true);
  assert.equal(downloads.length, 1);
  assert.equal(downloads[0].items.length, 2);
  assert.equal(downloads[0].items[0].status, 'queued');
  assert.equal(downloads[0].items[0].mirrors.length, 2);
});

test('analyzeSmartLinks preserves filenames containing malformed percent sequences', () => {
  const report = analyzeSmartLinks(
    'https://example.org/files/backup_100%_final.zip',
    DEFAULT_PACKAGIZER_RULES,
    DEFAULT_SETTINGS
  );
  assert.equal(report.packages.length, 1);
  assert.equal(report.packages[0].items[0].filename, 'backup_100%_final.zip');
});
