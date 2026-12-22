import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatBytes,
  formatEta,
  summarizePackage,
  switchToNextMirror,
  tickDownloadEngine,
} from './downloadEngine';
import { INITIAL_DOWNLOAD_PACKAGES } from './seedData';

test('summarizePackage calculates aggregate progress and active speed', () => {
  const pkg = INITIAL_DOWNLOAD_PACKAGES[0];
  const summary = summarizePackage(pkg);
  assert.equal(summary.status, 'downloading');
  assert.equal(summary.activeCount, 1);
  assert.equal(summary.completedCount, 1);
  assert.ok(summary.progressPercent > 50 && summary.progressPercent < 60);
  assert.ok(summary.etaSeconds !== null && summary.etaSeconds > 0);
});

test('tickDownloadEngine respects global speed limit and max concurrent downloads', () => {
  const result = tickDownloadEngine(
    INITIAL_DOWNLOAD_PACKAGES,
    { maxConcurrentDownloads: 2, speedLimitKBps: 2048, maxChunksPerFile: 8 },
    true,
    1,
    1
  );

  // Speed limit is 2048 KB/s = 2,097,152 B/s (allow tiny rounding tolerance)
  assert.ok(result.totalSpeedBytesPerSec <= 2048 * 1024 + 4096);

  const activeItems = result.packages.flatMap((p) => p.items).filter((i) => i.status === 'downloading');
  assert.equal(activeItems.length, 2);
});

test('tickDownloadEngine freezes speed when paused/stopped', () => {
  const result = tickDownloadEngine(
    INITIAL_DOWNLOAD_PACKAGES,
    { maxConcurrentDownloads: 3, speedLimitKBps: 0, maxChunksPerFile: 8 },
    false,
    1,
    1
  );
  assert.equal(result.totalSpeedBytesPerSec, 0);
});

test('switchToNextMirror cycles to failover mirror and clears error', () => {
  const errored = INITIAL_DOWNLOAD_PACKAGES[3].items[0];
  assert.equal(errored.status, 'error');
  assert.equal(errored.hosterName, 'Rapidgator');

  const switched = switchToNextMirror(errored);
  assert.equal(switched.status, 'queued');
  assert.equal(switched.hosterName, 'Archive.org');
  assert.equal(switched.activeMirrorIndex, 1);
  assert.equal(switched.errorMessage, undefined);
});

test('formatBytes and formatEta format human-readable French units cleanly', () => {
  assert.equal(formatBytes(0), '0 o');
  assert.equal(formatBytes(1536), '1.5 Ko');
  assert.equal(formatBytes(2 * 1024 * 1024 * 1024), '2.0 Go');
  assert.equal(formatEta(45), '45s');
  assert.equal(formatEta(125), '2m 05s');
  assert.equal(formatEta(3660), '1h 01m');
});
