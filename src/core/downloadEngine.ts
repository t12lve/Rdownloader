import { detectHoster } from './smartLinks';
import type { AppSettings, DownloadItem, DownloadPackage, DownloadStatus, Priority } from './types';

export interface PackageSummary {
  totalBytes: number;
  downloadedBytes: number;
  progressPercent: number;
  totalSpeedBytesPerSec: number;
  etaSeconds: number | null;
  status: DownloadStatus;
  completedCount: number;
  activeCount: number;
  errorCount: number;
}

const PRIORITY_WEIGHT: Record<Priority, number> = {
  high: 3,
  normal: 2,
  low: 1,
};

export function summarizePackage(pkg: DownloadPackage): PackageSummary {
  let totalBytes = 0;
  let downloadedBytes = 0;
  let totalSpeedBytesPerSec = 0;
  let completedCount = 0;
  let activeCount = 0;
  let errorCount = 0;
  let queuedCount = 0;
  let pausedCount = 0;
  let extractingCount = 0;

  for (const item of pkg.items) {
    totalBytes += item.sizeBytes;
    downloadedBytes += Math.min(item.downloadedBytes, item.sizeBytes);
    if (item.status === 'downloading') {
      activeCount += 1;
      totalSpeedBytesPerSec += item.speedBytesPerSec;
    } else if (item.status === 'completed') {
      completedCount += 1;
    } else if (item.status === 'error') {
      errorCount += 1;
    } else if (item.status === 'queued') {
      queuedCount += 1;
    } else if (item.status === 'paused') {
      pausedCount += 1;
    } else if (item.status === 'extracting') {
      extractingCount += 1;
    }
  }

  const progressPercent = totalBytes > 0 ? Math.min(100, (downloadedBytes / totalBytes) * 100) : 0;
  const remainingBytes = Math.max(0, totalBytes - downloadedBytes);
  const etaSeconds =
    totalSpeedBytesPerSec > 0 ? Math.ceil(remainingBytes / totalSpeedBytesPerSec) : null;

  let status: DownloadStatus = 'stopped';
  if (pkg.items.length > 0 && completedCount === pkg.items.length) {
    status = 'completed';
  } else if (extractingCount > 0) {
    status = 'extracting';
  } else if (activeCount > 0) {
    status = 'downloading';
  } else if (queuedCount > 0) {
    status = 'queued';
  } else if (errorCount > 0) {
    status = 'error';
  } else if (pausedCount > 0) {
    status = 'paused';
  }

  return {
    totalBytes,
    downloadedBytes,
    progressPercent,
    totalSpeedBytesPerSec,
    etaSeconds,
    status,
    completedCount,
    activeCount,
    errorCount,
  };
}

export function generateDeterministicSha256(seedText: string): string {
  const hexChars = '0123456789abcdef';
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  let out = '';
  for (let i = 0; i < 64; i++) {
    const c = seedText.charCodeAt(i % seedText.length);
    h1 = Math.imul(h1 ^ (c + i * 17), 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ((h1 >>> 3) + i), 0x27d4eb2d) >>> 0;
    out += hexChars[(h1 ^ h2) & 0xf];
  }
  return out;
}

/**
 * Advances all download packages by deltaSeconds, enforcing:
 * - maxConcurrentDownloads (scheduled by Priority: high > normal > low)
 * - global speedLimitKBps (distributed proportionally across active items)
 * - multi-chunk progress bars
 * - automatic archive extraction transition when complete
 */
export function tickDownloadEngine(
  packages: DownloadPackage[],
  settings: Pick<AppSettings, 'maxConcurrentDownloads' | 'speedLimitKBps' | 'maxChunksPerFile'>,
  engineRunning: boolean,
  deltaSeconds: number,
  tickCounter: number
): { packages: DownloadPackage[]; totalSpeedBytesPerSec: number } {
  if (!engineRunning || deltaSeconds <= 0) {
    const frozen = packages.map((pkg) => ({
      ...pkg,
      items: pkg.items.map((item) =>
        item.status === 'downloading'
          ? { ...item, speedBytesPerSec: 0 }
          : item
      ),
    }));
    return { packages: frozen, totalSpeedBytesPerSec: 0 };
  }

  // Deep-shallow clone items to mutate cleanly
  const nextPackages: DownloadPackage[] = packages.map((pkg) => ({
    ...pkg,
    items: pkg.items.map((item) => ({
      ...item,
      chunkProgress: [...item.chunkProgress],
    })),
  }));

  // 1. Collect currently downloading and queued items to schedule slots
  const activeRefs: { pkg: DownloadPackage; item: DownloadItem }[] = [];
  const queuedRefs: { pkg: DownloadPackage; item: DownloadItem }[] = [];

  for (const pkg of nextPackages) {
    for (const item of pkg.items) {
      if (item.status === 'extracting') {
        // Finish extraction on next tick
        item.status = 'completed';
        item.completedAt = Date.now();
        item.speedBytesPerSec = 0;
        if (item.verifyChecksum && !item.sha256) {
          item.sha256 = generateDeterministicSha256(`${item.filename}:${item.sizeBytes}`);
        }
        continue;
      }
      if (item.status === 'downloading') {
        activeRefs.push({ pkg, item });
      } else if (item.status === 'queued') {
        queuedRefs.push({ pkg, item });
      }
    }
  }

  // Promote queued items into open concurrent slots sorted by priority
  queuedRefs.sort((a, b) => {
    const diff = PRIORITY_WEIGHT[b.item.priority] - PRIORITY_WEIGHT[a.item.priority];
    if (diff !== 0) return diff;
    return a.item.addedAt - b.item.addedAt;
  });

  while (activeRefs.length < settings.maxConcurrentDownloads && queuedRefs.length > 0) {
    const promoted = queuedRefs.shift()!;
    promoted.item.status = 'downloading';
    activeRefs.push(promoted);
  }

  // If maxConcurrentDownloads was lowered, gracefully re-queue excess items
  while (activeRefs.length > settings.maxConcurrentDownloads) {
    const demoted = activeRefs.pop()!;
    demoted.item.status = 'queued';
    demoted.item.speedBytesPerSec = 0;
  }

  if (activeRefs.length === 0) {
    return { packages: nextPackages, totalSpeedBytesPerSec: 0 };
  }

  // 2. Compute natural speed per active item based on hoster + chunks + subtle realistic variance
  const rawSpeeds = activeRefs.map(({ item }, idx) => {
    const hoster = detectHoster(item.url);
    const chunkFactor = 0.55 + Math.min(item.chunks, settings.maxChunksPerFile) / 14;
    const wave = 0.88 + 0.24 * Math.abs(Math.sin((tickCounter + idx * 1.7) * 0.65));
    return hoster.estimatedSpeedKBps * 1024 * chunkFactor * wave;
  });

  const rawSum = rawSpeeds.reduce((acc, s) => acc + s, 0);
  const limitBytesPerSec = settings.speedLimitKBps > 0 ? settings.speedLimitKBps * 1024 : Infinity;
  const throttleRatio = rawSum > limitBytesPerSec ? limitBytesPerSec / rawSum : 1;

  let totalSpeedBytesPerSec = 0;

  for (let i = 0; i < activeRefs.length; i++) {
    const { pkg, item } = activeRefs[i];
    const speed = Math.max(1024, Math.round(rawSpeeds[i] * throttleRatio));
    const deltaBytes = Math.round(speed * deltaSeconds);
    item.downloadedBytes = Math.min(item.sizeBytes, item.downloadedBytes + deltaBytes);

    // Update individual chunk bars cleanly
    const overallRatio = item.sizeBytes > 0 ? item.downloadedBytes / item.sizeBytes : 1;
    const chunkCount = Math.max(1, item.chunkProgress.length);
    for (let c = 0; c < chunkCount; c++) {
      const offset = ((c % 3) - 1) * 0.04;
      item.chunkProgress[c] =
        overallRatio >= 1 ? 1 : Math.max(0, Math.min(0.99, overallRatio + offset * (1 - overallRatio)));
    }

    if (item.downloadedBytes >= item.sizeBytes) {
      item.speedBytesPerSec = 0;
      item.chunkProgress = item.chunkProgress.map(() => 1);
      if (item.verifyChecksum && !item.sha256) {
        item.sha256 = generateDeterministicSha256(`${item.filename}:${item.sizeBytes}`);
      }
      if (pkg.autoExtract && (item.isArchivePart || item.category === 'Archive')) {
        item.status = 'extracting';
      } else {
        item.status = 'completed';
        item.completedAt = Date.now();
      }
    } else {
      item.speedBytesPerSec = speed;
      totalSpeedBytesPerSec += speed;
    }
  }

  // Mark package extracted once all items completed
  for (const pkg of nextPackages) {
    if (pkg.autoExtract && pkg.items.length > 0 && pkg.items.every((it) => it.status === 'completed')) {
      pkg.extracted = true;
    }
  }

  return { packages: nextPackages, totalSpeedBytesPerSec };
}

export function switchToNextMirror(item: DownloadItem): DownloadItem {
  if (item.mirrors.length <= 1) {
    return { ...item, status: 'queued', errorMessage: undefined };
  }
  const nextIdx = (item.activeMirrorIndex + 1) % item.mirrors.length;
  const nextMirror = item.mirrors[nextIdx];
  return {
    ...item,
    activeMirrorIndex: nextIdx,
    url: nextMirror.url,
    hosterId: nextMirror.hosterId,
    hosterName: nextMirror.hosterName,
    status: 'queued',
    errorMessage: undefined,
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 o';
  const units = ['o', 'Ko', 'Mo', 'Go', 'To'];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value >= 100 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function formatSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '—';
  return `${formatBytes(bytesPerSec)}/s`;
}

export function formatEta(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return '—';
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins < 60) return `${mins}m ${secs.toString().padStart(2, '0')}s`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins.toString().padStart(2, '0')}m`;
}
