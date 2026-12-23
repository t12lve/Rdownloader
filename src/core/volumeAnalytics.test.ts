import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAnnualWrapped,
  buildShareLinks,
  createSeedVolumeLogs,
  exportVolumeLogsCsv,
  exportVolumeLogsJson,
  getAvailableYears,
  type VolumeLogEntry,
} from './volumeAnalytics';

test('buildAnnualWrapped aggregates volume, files, and top 3 peak months for a single year', () => {
  const GB = 1024 ** 3;
  const logs: VolumeLogEntry[] = [
    {
      id: '1',
      timestamp: Date.UTC(2026, 2, 10), // Mars: 300 Go
      bytes: 300 * GB,
      filename: 'pack_a.rar',
      hosterName: '1Fichier',
      category: 'Archive',
      avgSpeedBytesPerSec: 40_000_000,
    },
    {
      id: '2',
      timestamp: Date.UTC(2026, 10, 5), // Novembre: 600 Go
      bytes: 600 * GB,
      filename: 'model_b.gguf',
      hosterName: 'Hugging Face',
      category: 'Modèle IA',
      avgSpeedBytesPerSec: 90_000_000,
    },
    {
      id: '3',
      timestamp: Date.UTC(2026, 10, 20), // Novembre: +200 Go -> 800 Go total
      bytes: 200 * GB,
      filename: 'video_c.mkv',
      hosterName: '1Fichier',
      category: 'Vidéo',
      avgSpeedBytesPerSec: 70_000_000,
    },
    {
      id: '4',
      timestamp: Date.UTC(2026, 6, 4), // Juillet: 100 Go
      bytes: 100 * GB,
      filename: 'iso_d.iso',
      hosterName: 'Ubuntu Mirrors',
      category: 'Image Disque',
      avgSpeedBytesPerSec: 50_000_000,
    },
    {
      id: '5',
      timestamp: Date.UTC(2025, 11, 1), // Excluded (different year)
      bytes: 999 * GB,
      filename: 'old_2025.zip',
      hosterName: 'MEGA',
      category: 'Archive',
      avgSpeedBytesPerSec: 30_000_000,
    },
  ];

  const wrapped = buildAnnualWrapped(logs, 2026);
  assert.equal(wrapped.year, 2026);
  assert.equal(wrapped.totalFiles, 4);
  assert.equal(wrapped.totalBytes, 1200 * GB);
  assert.equal(wrapped.peakSpeedBytesPerSec, 90_000_000);
  assert.equal(wrapped.peakMonth?.label, 'Novembre');
  assert.equal(wrapped.peakMonth?.bytes, 800 * GB);
  assert.deepEqual(
    wrapped.topMonths.map((m) => m.label),
    ['Novembre', 'Mars', 'Juillet']
  );
  assert.equal(wrapped.topHosters[0].name, 'Hugging Face');
  assert.equal(wrapped.topHosters[0].bytes, 600 * GB);
});

test('getAvailableYears returns descending unique years from seed logs', () => {
  const logs = createSeedVolumeLogs();
  const years = getAvailableYears(logs);
  assert.deepEqual(years, [2026, 2025]);
});

test('buildShareLinks generates encoded share URLs for all 7 networks with real metrics', () => {
  const logs = createSeedVolumeLogs();
  const wrapped = buildAnnualWrapped(logs, 2026);
  const links = buildShareLinks(wrapped, 'https://t12lve.github.io/Rdownloader/');

  assert.equal(links.length, 7);
  const byId = Object.fromEntries(links.map((l) => [l.id, l.url]));
  assert.match(byId.x, /^https:\/\/twitter\.com\/intent\/tweet\?text=/);
  assert.match(byId.bluesky, /^https:\/\/bsky\.app\/intent\/compose\?text=/);
  assert.match(byId.linkedin, /^https:\/\/www\.linkedin\.com\/feed\//);
  assert.match(byId.reddit, /^https:\/\/www\.reddit\.com\/submit\?/);
  assert.match(byId.whatsapp, /^https:\/\/api\.whatsapp\.com\/send\?text=/);
  assert.match(byId.telegram, /^https:\/\/t\.me\/share\/url\?/);
  assert.match(byId.email, /^mailto:\?subject=/);
  assert.ok(decodeURIComponent(byId.x).includes('2026'));
  assert.ok(decodeURIComponent(byId.x).includes('Novembre'));
});

test('exportVolumeLogsCsv and exportVolumeLogsJson produce structured exports', () => {
  const logs = createSeedVolumeLogs().slice(0, 3);
  const csv = exportVolumeLogsCsv(logs);
  assert.ok(csv.startsWith('id,date_iso,filename,hoster,category,bytes,avg_speed_bps\n'));
  assert.equal(csv.split('\n').length, 4);

  const json = JSON.parse(exportVolumeLogsJson(logs)) as {
    generator: string;
    entriesCount: number;
    logs: VolumeLogEntry[];
  };
  assert.equal(json.generator, 'BloodDownloader');
  assert.equal(json.entriesCount, 3);
  assert.equal(json.logs.length, 3);
});
