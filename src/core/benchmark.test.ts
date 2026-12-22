import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProfilePresets,
  classifyStorageTier,
  detectActiveProfile,
  formatSpeedLimitLabel,
  recommendProfileFromBenchmark,
  type BenchmarkMetrics,
} from './benchmark';

test('classifyStorageTier distinguishes HDD, SSD SATA, and NVMe accurately', () => {
  assert.equal(classifyStorageTier(95, 180), 'hdd');
  assert.equal(classifyStorageTier(420, 8500), 'ssd_sata');
  assert.equal(classifyStorageTier(1850, 42000), 'nvme');
});

test('recommendProfileFromBenchmark recommends Max on fast NVMe + fiber', () => {
  const metrics: BenchmarkMetrics = {
    diskWriteMBps: 1900,
    diskRandomIops: 48000,
    storageTier: 'nvme',
    storageLabel: 'SSD NVMe',
    networkDownloadMbps: 650,
    networkLatencyMs: 12,
    networkJitterMs: 2,
    cpuCores: 12,
    measuredAt: 1700000000000,
  };

  const rec = recommendProfileFromBenchmark(metrics);
  assert.equal(rec.recommendedProfile, 'max');
  assert.equal(rec.profiles.max.speedLimitKBps, 0);
  assert.equal(rec.profiles.max.maxChunksPerFile, 16);
  assert.ok(rec.profiles.max.maxConcurrentDownloads >= 6);
  assert.ok(rec.profiles.discret.speedLimitKBps > 0);
  assert.ok(rec.profiles.discret.speedLimitKBps < rec.profiles.moyen.speedLimitKBps);
});

test('buildProfilePresets protects HDD from excessive parallel chunks', () => {
  const hddMetrics: BenchmarkMetrics = {
    diskWriteMBps: 110,
    diskRandomIops: 220,
    storageTier: 'hdd',
    storageLabel: 'Disque dur (HDD)',
    networkDownloadMbps: 300,
    networkLatencyMs: 22,
    networkJitterMs: 4,
    cpuCores: 8,
    measuredAt: 1700000000000,
  };

  const rec = recommendProfileFromBenchmark(hddMetrics);
  assert.equal(rec.recommendedProfile, 'moyen');
  assert.equal(rec.bottleneck, 'storage');
  assert.ok(rec.profiles.moyen.maxConcurrentDownloads <= 2);
  assert.ok(rec.profiles.moyen.maxChunksPerFile <= 4);
  assert.ok(rec.profiles.max.maxChunksPerFile <= 6);
});

test('recommendProfileFromBenchmark recommends Discret on constrained or high-latency network', () => {
  const slowNet: BenchmarkMetrics = {
    diskWriteMBps: 450,
    diskRandomIops: 9000,
    storageTier: 'ssd_sata',
    storageLabel: 'SSD SATA',
    networkDownloadMbps: 14,
    networkLatencyMs: 145,
    networkJitterMs: 28,
    cpuCores: 4,
    measuredAt: 1700000000000,
  };

  const rec = recommendProfileFromBenchmark(slowNet);
  assert.equal(rec.recommendedProfile, 'discret');
  assert.equal(rec.profiles.discret.maxConcurrentDownloads, 1);
  assert.equal(rec.profiles.discret.maxChunksPerFile, 2);
});

test('detectActiveProfile identifies discret, moyen, max, and custom settings', () => {
  const presets = buildProfilePresets(null);

  assert.equal(detectActiveProfile(presets.discret, presets), 'discret');
  assert.equal(detectActiveProfile(presets.moyen, presets), 'moyen');
  assert.equal(detectActiveProfile(presets.max, presets), 'max');
  assert.equal(
    detectActiveProfile(
      { maxConcurrentDownloads: 5, maxChunksPerFile: 10, speedLimitKBps: 4096 },
      presets
    ),
    'custom'
  );
  assert.equal(formatSpeedLimitLabel(0), 'Illimité');
  assert.equal(formatSpeedLimitLabel(2048), '2.0 Mo/s');
});
