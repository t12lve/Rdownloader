import type { AppSettings } from './types';

export type PerformanceProfileId = 'discret' | 'moyen' | 'max';
export type ActiveProfileId = PerformanceProfileId | 'custom';
export type StorageTier = 'hdd' | 'ssd_sata' | 'nvme';
export type BottleneckKind = 'storage' | 'network' | 'balanced';

export interface BenchmarkMetrics {
  diskWriteMBps: number;
  diskRandomIops: number;
  storageTier: StorageTier;
  storageLabel: string;
  networkDownloadMbps: number;
  networkLatencyMs: number;
  networkJitterMs: number;
  cpuCores: number;
  measuredAt: number;
}

export interface PerformanceProfileSpec {
  id: PerformanceProfileId;
  label: string;
  tagline: string;
  maxConcurrentDownloads: number;
  maxChunksPerFile: number;
  speedLimitKBps: number; // 0 = unlimited
}

export interface BenchmarkRecommendation {
  recommendedProfile: PerformanceProfileId;
  bottleneck: BottleneckKind;
  rationale: string;
  profiles: Record<PerformanceProfileId, PerformanceProfileSpec>;
}

export function classifyStorageTier(writeMBps: number, randomIops: number): StorageTier {
  if (writeMBps >= 600 && randomIops >= 15000) {
    return 'nvme';
  }
  if (writeMBps >= 180 && randomIops >= 4000) {
    return 'ssd_sata';
  }
  return 'hdd';
}

export function getStorageTierLabel(tier: StorageTier): string {
  switch (tier) {
    case 'nvme':
      return 'SSD NVMe';
    case 'ssd_sata':
      return 'SSD SATA';
    case 'hdd':
      return 'Disque dur (HDD)';
  }
}

function roundToStep(value: number, step: number, min: number): number {
  return Math.max(min, Math.round(value / step) * step);
}

/**
 * Builds the 3 performance profiles ("Discret", "Moyen", "Max").
 * When benchmark metrics are provided, concurrency, chunks per file,
 * and bandwidth limits are calibrated to the measured disk/SSD tier
 * and network connection speed.
 */
export function buildProfilePresets(
  metrics: BenchmarkMetrics | null
): Record<PerformanceProfileId, PerformanceProfileSpec> {
  if (!metrics) {
    return {
      discret: {
        id: 'discret',
        label: 'Discret',
        tagline: 'Arrière-plan silencieux, idéal pour visio, navigation ou jeu',
        maxConcurrentDownloads: 1,
        maxChunksPerFile: 2,
        speedLimitKBps: 2048,
      },
      moyen: {
        id: 'moyen',
        label: 'Moyen',
        tagline: 'Équilibre optimal entre débit soutenu et confort système',
        maxConcurrentDownloads: 3,
        maxChunksPerFile: 8,
        speedLimitKBps: 0,
      },
      max: {
        id: 'max',
        label: 'Max',
        tagline: 'Puissance maximale sur toute la connexion et le SSD',
        maxConcurrentDownloads: 6,
        maxChunksPerFile: 16,
        speedLimitKBps: 0,
      },
    };
  }

  const measuredKBps = Math.max(512, Math.round((metrics.networkDownloadMbps * 1000) / 8));
  const cores = Math.max(2, metrics.cpuCores);

  // Storage-safe concurrency & chunk limits
  let moyenConcurrent: number;
  let moyenChunks: number;
  let maxConcurrent: number;
  let maxChunks: number;

  if (metrics.storageTier === 'hdd') {
    // Protect mechanical platters from head thrashing
    moyenConcurrent = 2;
    moyenChunks = 4;
    maxConcurrent = 3;
    maxChunks = 6;
  } else if (metrics.storageTier === 'ssd_sata') {
    moyenConcurrent = 3;
    moyenChunks = 8;
    maxConcurrent = Math.min(6, Math.max(4, Math.floor(cores / 2) + 1));
    maxChunks = 12;
  } else {
    // NVMe handles deep parallel queues effortlessly
    moyenConcurrent = 4;
    moyenChunks = 8;
    maxConcurrent = Math.min(8, Math.max(6, Math.floor(cores / 2) + 2));
    maxChunks = 16;
  }

  // Bandwidth limits calibrated to actual connection speed
  const discretLimitKBps = roundToStep(measuredKBps * 0.25, 256, 512);
  const moyenLimitKBps =
    metrics.networkDownloadMbps >= 20
      ? roundToStep(measuredKBps * 0.7, 512, 1024)
      : 0;

  return {
    discret: {
      id: 'discret',
      label: 'Discret',
      tagline: 'Limite à ~25 % du débit pour garder une latence basse en arrière-plan',
      maxConcurrentDownloads: 1,
      maxChunksPerFile: 2,
      speedLimitKBps: discretLimitKBps,
    },
    moyen: {
      id: 'moyen',
      label: 'Moyen',
      tagline: 'Exploite ~70 % de la ligne tout en préservant votre disque et votre réseau',
      maxConcurrentDownloads: moyenConcurrent,
      maxChunksPerFile: moyenChunks,
      speedLimitKBps: moyenLimitKBps,
    },
    max: {
      id: 'max',
      label: 'Max',
      tagline:
        metrics.storageTier === 'hdd'
          ? 'Débit illimité plafonné en segments pour éviter la saturation HDD'
          : 'Débit illimité et parallélisme maximal calibré pour votre SSD',
      maxConcurrentDownloads: maxConcurrent,
      maxChunksPerFile: maxChunks,
      speedLimitKBps: 0,
    },
  };
}

/**
 * Evaluates benchmark results to suggest the best profile and explain the bottleneck.
 */
export function recommendProfileFromBenchmark(
  metrics: BenchmarkMetrics
): BenchmarkRecommendation {
  const profiles = buildProfilePresets(metrics);
  const networkMBps = metrics.networkDownloadMbps / 8;

  let bottleneck: BottleneckKind = 'balanced';
  if (
    metrics.storageTier === 'hdd' &&
    (networkMBps >= 25 || networkMBps > metrics.diskWriteMBps * 0.3)
  ) {
    bottleneck = 'storage';
  } else if (metrics.networkDownloadMbps < 40 && metrics.storageTier !== 'hdd') {
    bottleneck = 'network';
  }

  let recommendedProfile: PerformanceProfileId;
  let rationale: string;

  if (
    metrics.networkDownloadMbps < 25 ||
    metrics.networkLatencyMs >= 120 ||
    metrics.diskWriteMBps < 60
  ) {
    recommendedProfile = 'discret';
    rationale = `Connexion contrainte (${metrics.networkDownloadMbps} Mbit/s, ${metrics.networkLatencyMs} ms) ou écriture disque lente (${metrics.diskWriteMBps} Mo/s) : le profil Discret évite la saturation du réseau et les micro-coupures.`;
  } else if (
    (metrics.storageTier === 'nvme' ||
      (metrics.storageTier === 'ssd_sata' && metrics.diskWriteMBps >= 320)) &&
    metrics.networkDownloadMbps >= 150 &&
    metrics.networkLatencyMs < 60
  ) {
    recommendedProfile = 'max';
    const maxP = profiles.max;
    rationale = `${metrics.storageLabel} rapide (${metrics.diskWriteMBps} Mo/s) + ligne performante (${metrics.networkDownloadMbps} Mbit/s, ${metrics.networkLatencyMs} ms) : le profil Max (${maxP.maxConcurrentDownloads} transferts, ${maxP.maxChunksPerFile} segments, débit illimité) exploite tout votre matériel sans goulot.`;
  } else {
    recommendedProfile = 'moyen';
    const moyP = profiles.moyen;
    rationale =
      metrics.storageTier === 'hdd'
        ? `Disque mécanique (${metrics.diskWriteMBps} Mo/s) détecté : le profil Moyen limite à ${moyP.maxConcurrentDownloads} transferts et ${moyP.maxChunksPerFile} segments pour préserver les têtes de lecture.`
        : `${metrics.storageLabel} (${metrics.diskWriteMBps} Mo/s) et connexion ${metrics.networkDownloadMbps} Mbit/s : le profil Moyen offre le meilleur équilibre débit/réactivité au quotidien.`;
  }

  return {
    recommendedProfile,
    bottleneck,
    rationale,
    profiles,
  };
}

/**
 * Detects which profile currently matches the active settings, or 'custom'.
 */
export function detectActiveProfile(
  settings: Pick<AppSettings, 'maxConcurrentDownloads' | 'maxChunksPerFile' | 'speedLimitKBps'>,
  profiles: Record<PerformanceProfileId, PerformanceProfileSpec>
): ActiveProfileId {
  for (const id of ['discret', 'moyen', 'max'] as const) {
    const p = profiles[id];
    if (
      settings.maxConcurrentDownloads === p.maxConcurrentDownloads &&
      settings.maxChunksPerFile === p.maxChunksPerFile &&
      settings.speedLimitKBps === p.speedLimitKBps
    ) {
      return id;
    }
  }
  return 'custom';
}

export function formatSpeedLimitLabel(speedLimitKBps: number): string {
  if (speedLimitKBps <= 0) return 'Illimité';
  if (speedLimitKBps >= 1024) {
    const mb = speedLimitKBps / 1024;
    return `${mb >= 10 ? mb.toFixed(0) : mb.toFixed(1)} Mo/s`;
  }
  return `${speedLimitKBps} Ko/s`;
}
