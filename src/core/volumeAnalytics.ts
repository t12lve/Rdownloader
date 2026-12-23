import { formatBytes, formatSpeed } from './downloadEngine';
import type { FileCategory } from './types';

export interface VolumeLogEntry {
  id: string;
  timestamp: number; // Unix ms
  bytes: number;
  filename: string;
  hosterName: string;
  category: FileCategory;
  avgSpeedBytesPerSec: number;
}

export interface MonthlyVolumeBucket {
  monthIndex: number; // 0..11
  label: string;
  shortLabel: string;
  bytes: number;
  files: number;
  sharePct: number;
}

export interface RankedMetricItem {
  name: string;
  bytes: number;
  files: number;
  sharePct: number;
}

export interface AnnualWrappedSummary {
  year: number;
  totalBytes: number;
  totalFiles: number;
  activeDays: number;
  avgSpeedBytesPerSec: number;
  peakSpeedBytesPerSec: number;
  monthly: MonthlyVolumeBucket[];
  topMonths: MonthlyVolumeBucket[];
  peakMonth: MonthlyVolumeBucket | null;
  topHosters: RankedMetricItem[];
  topCategories: RankedMetricItem[];
  personaTitle: string;
  personaSubtitle: string;
}

export interface SocialShareLink {
  id: 'x' | 'bluesky' | 'linkedin' | 'reddit' | 'whatsapp' | 'telegram' | 'email';
  label: string;
  url: string;
}

export const FRENCH_MONTHS = [
  { label: 'Janvier', short: 'Jan' },
  { label: 'Février', short: 'Fév' },
  { label: 'Mars', short: 'Mar' },
  { label: 'Avril', short: 'Avr' },
  { label: 'Mai', short: 'Mai' },
  { label: 'Juin', short: 'Juin' },
  { label: 'Juillet', short: 'Juil' },
  { label: 'Août', short: 'Août' },
  { label: 'Septembre', short: 'Sep' },
  { label: 'Octobre', short: 'Oct' },
  { label: 'Novembre', short: 'Nov' },
  { label: 'Décembre', short: 'Déc' },
] as const;

/**
 * Deterministic multi-year volume logs (2025 & 2026) so the user can inspect
 * complete annual Wrapped recaps immediately while every new completed transfer
 * appends live entries on top.
 */
export function createSeedVolumeLogs(): VolumeLogEntry[] {
  const specs: Array<{
    year: number;
    month: number; // 0..11
    day: number;
    filename: string;
    hosterName: string;
    category: FileCategory;
    gb: number;
    mbps: number;
  }> = [
    // 2026 (full year up to Dec 22, 2026 — peaks in Novembre, Mars, Octobre)
    { year: 2026, month: 0, day: 8, filename: 'ArchLinux-2026.01-x86_64-Bundle.iso', hosterName: 'GitHub Releases', category: 'Image Disque', gb: 142, mbps: 48 },
    { year: 2026, month: 0, day: 19, filename: 'Blender_4.3_Studio_Libraries.part1.rar', hosterName: '1Fichier', category: 'Archive', gb: 96, mbps: 42 },
    { year: 2026, month: 1, day: 6, filename: 'Qwen2.5-Coder-32B-Instruct-Q5_K_M.gguf', hosterName: 'Hugging Face', category: 'Modèle IA', gb: 184, mbps: 66 },
    { year: 2026, month: 1, day: 21, filename: 'DaVinci_Resolve_Footage_RAW_4K.tar.zst', hosterName: 'Gofile', category: 'Vidéo', gb: 132, mbps: 54 },
    { year: 2026, month: 2, day: 5, filename: 'Llama-4-Scout-Instruct-Weights.gguf', hosterName: 'Hugging Face', category: 'Modèle IA', gb: 318, mbps: 78 },
    { year: 2026, month: 2, day: 17, filename: 'Cinema_ProRes_Master_Archive_2026.part1.rar', hosterName: '1Fichier', category: 'Vidéo', gb: 264, mbps: 61 },
    { year: 2026, month: 2, day: 28, filename: 'Unreal_Engine_5.6_Megascans_Pack.7z.001', hosterName: 'Pixeldrain', category: 'Archive', gb: 148, mbps: 59 },
    { year: 2026, month: 3, day: 11, filename: 'Ubuntu-26.04-Beta-MultiArch-Mirrors.iso', hosterName: 'Ubuntu Mirrors', category: 'Image Disque', gb: 215, mbps: 72 },
    { year: 2026, month: 3, day: 24, filename: 'FLAC_Studio_Sessions_24bit_96kHz.zip', hosterName: 'MEGA', category: 'Audio', gb: 88, mbps: 39 },
    { year: 2026, month: 4, day: 9, filename: 'Rust_Cross_Toolchains_2026_AllTargets.tar.xz', hosterName: 'GitHub Releases', category: 'Code & Binaires', gb: 164, mbps: 68 },
    { year: 2026, month: 4, day: 22, filename: 'Sentinel2_Europe_Ortho_Tiles.tar.zst', hosterName: 'Archive.org', category: 'Archive', gb: 210, mbps: 45 },
    { year: 2026, month: 5, day: 7, filename: 'DeepSeek-V3-Distill-Q4_K_M.gguf', hosterName: 'Hugging Face', category: 'Modèle IA', gb: 276, mbps: 81 },
    { year: 2026, month: 5, day: 25, filename: 'HDRI_Haven_16K_Complete_Pack.7z', hosterName: '1Fichier', category: 'Archive', gb: 118, mbps: 52 },
    { year: 2026, month: 6, day: 12, filename: 'Festival_Montreux_4K_Broadcast_Masters.mkv', hosterName: 'Gofile', category: 'Vidéo', gb: 224, mbps: 63 },
    { year: 2026, month: 6, day: 29, filename: 'NixOS_Offline_Store_Snapshot.tar.zst', hosterName: 'Archive.org', category: 'Image Disque', gb: 112, mbps: 49 },
    { year: 2026, month: 7, day: 15, filename: 'Summer_Drone_8K_RAW_Alps.part1.rar', hosterName: 'Pixeldrain', category: 'Vidéo', gb: 192, mbps: 57 },
    { year: 2026, month: 8, day: 4, filename: 'Fedora_43_Workstation_Lab_Images.iso', hosterName: 'Ubuntu Mirrors', category: 'Image Disque', gb: 168, mbps: 64 },
    { year: 2026, month: 8, day: 20, filename: 'Whisper_Large_V4_Multilingual_Dataset.tar', hosterName: 'Hugging Face', category: 'Modèle IA', gb: 254, mbps: 76 },
    { year: 2026, month: 9, day: 6, filename: 'Blender_4.4_Production_Assets_Full.part1.rar', hosterName: '1Fichier', category: 'Archive', gb: 342, mbps: 74 },
    { year: 2026, month: 9, day: 18, filename: 'Mistral_Large_2026_Quantized_Suite.gguf', hosterName: 'Hugging Face', category: 'Modèle IA', gb: 298, mbps: 88 },
    { year: 2026, month: 10, day: 3, filename: 'Cinema_8K_DolbyVision_Master_Reel.mkv', hosterName: '1Fichier', category: 'Vidéo', gb: 468, mbps: 94 },
    { year: 2026, month: 10, day: 14, filename: 'OpenWeights_Vision_70B_FP8.safetensors', hosterName: 'Hugging Face', category: 'Modèle IA', gb: 386, mbps: 91 },
    { year: 2026, month: 10, day: 26, filename: 'GameDev_PBR_Textures_Complete_2026.part1.rar', hosterName: 'Real-Debrid', category: 'Archive', gb: 244, mbps: 86 },
    { year: 2026, month: 11, day: 5, filename: 'Debian_14_Live_Archive_Mirror.iso', hosterName: 'GitHub Releases', category: 'Image Disque', gb: 265, mbps: 79 },
    { year: 2026, month: 11, day: 18, filename: 'EndOfYear_Backup_Studio_Projects.7z.001', hosterName: '1Fichier', category: 'Archive', gb: 312, mbps: 84 },

    // 2025 (complete previous year for multi-year Wrapped switching)
    { year: 2025, month: 0, day: 14, filename: 'Ubuntu_24.04.2_LTS_Mirror_Pack.iso', hosterName: 'Ubuntu Mirrors', category: 'Image Disque', gb: 130, mbps: 44 },
    { year: 2025, month: 2, day: 10, filename: 'Blender_4.2_OpenMovies_4K.mkv', hosterName: 'Gofile', category: 'Vidéo', gb: 245, mbps: 52 },
    { year: 2025, month: 4, day: 19, filename: 'Llama-3.3-70B-Instruct-Q4_K_M.gguf', hosterName: 'Hugging Face', category: 'Modèle IA', gb: 390, mbps: 67 },
    { year: 2025, month: 6, day: 9, filename: 'SoundDesign_Foley_Library_2025.zip', hosterName: '1Fichier', category: 'Audio', gb: 178, mbps: 49 },
    { year: 2025, month: 8, day: 23, filename: 'SteamOS_Recovery_And_SDK_Bundles.tar.gz', hosterName: 'GitHub Releases', category: 'Code & Binaires', gb: 212, mbps: 58 },
    { year: 2025, month: 9, day: 12, filename: 'Cinema_LUTs_And_RAW_Plates_2025.part1.rar', hosterName: '1Fichier', category: 'Archive', gb: 520, mbps: 73 },
    { year: 2025, month: 10, day: 28, filename: 'ArchiveOrg_Software_Preservation_2025.tar', hosterName: 'Archive.org', category: 'Archive', gb: 310, mbps: 55 },
    { year: 2025, month: 11, day: 16, filename: 'ProRes_Documentary_Final_Cut.mkv', hosterName: 'Pixeldrain', category: 'Vidéo', gb: 295, mbps: 62 },
  ];

  const GB = 1024 * 1024 * 1024;
  return specs
    .map((s, idx) => ({
      id: `log-seed-${s.year}-${idx}`,
      timestamp: Date.UTC(s.year, s.month, s.day, 14, (idx * 7) % 60, 0),
      bytes: Math.round(s.gb * GB),
      filename: s.filename,
      hosterName: s.hosterName,
      category: s.category,
      avgSpeedBytesPerSec: Math.round(s.mbps * 1024 * 1024),
    }))
    .sort((a, b) => b.timestamp - a.timestamp);
}

export function getAvailableYears(logs: VolumeLogEntry[], fallbackYear = 2026): number[] {
  const years = new Set<number>();
  for (const entry of logs) {
    years.add(new Date(entry.timestamp).getUTCFullYear());
  }
  if (years.size === 0) {
    years.add(fallbackYear);
  }
  return Array.from(years).sort((a, b) => b - a);
}

export function computePersona(
  totalBytes: number,
  topCategory: RankedMetricItem | undefined
): { title: string; subtitle: string } {
  const tb = totalBytes / 1024 ** 4;
  if (tb >= 4) {
    return {
      title: 'Archiviste Térascale',
      subtitle: topCategory
        ? `Maîtrise multi-segments portée par vos transferts ${topCategory.name.toLowerCase()}.`
        : 'Débit soutenu et volume massif tout au long de l’année.',
    };
  }
  if (tb >= 1.5) {
    return {
      title: 'Bâtisseur Haute-Vitesse',
      subtitle: topCategory
        ? `Un rythme régulier dominé par la catégorie ${topCategory.name}.`
        : 'Des transferts réguliers et optimisés toute l’année.',
    };
  }
  return {
    title: 'Explorateur Précis',
    subtitle: topCategory
      ? `Sélection ciblée orientée ${topCategory.name.toLowerCase()}.`
      : 'Volume maîtrisé et transferts vérifiés.',
  };
}

export function buildAnnualWrapped(
  logs: VolumeLogEntry[],
  year: number
): AnnualWrappedSummary {
  const yearLogs = logs.filter((entry) => new Date(entry.timestamp).getUTCFullYear() === year);

  const monthly: MonthlyVolumeBucket[] = FRENCH_MONTHS.map((m, idx) => ({
    monthIndex: idx,
    label: m.label,
    shortLabel: m.short,
    bytes: 0,
    files: 0,
    sharePct: 0,
  }));

  const hosterMap = new Map<string, { bytes: number; files: number }>();
  const categoryMap = new Map<string, { bytes: number; files: number }>();
  const activeDayKeys = new Set<string>();

  let totalBytes = 0;
  let speedSum = 0;
  let peakSpeedBytesPerSec = 0;

  for (const entry of yearLogs) {
    const dt = new Date(entry.timestamp);
    const monthIdx = dt.getUTCMonth();
    const dayKey = `${dt.getUTCFullYear()}-${monthIdx}-${dt.getUTCDate()}`;
    activeDayKeys.add(dayKey);

    totalBytes += entry.bytes;
    speedSum += entry.avgSpeedBytesPerSec;
    if (entry.avgSpeedBytesPerSec > peakSpeedBytesPerSec) {
      peakSpeedBytesPerSec = entry.avgSpeedBytesPerSec;
    }

    const bucket = monthly[monthIdx];
    bucket.bytes += entry.bytes;
    bucket.files += 1;

    const h = hosterMap.get(entry.hosterName) ?? { bytes: 0, files: 0 };
    h.bytes += entry.bytes;
    h.files += 1;
    hosterMap.set(entry.hosterName, h);

    const c = categoryMap.get(entry.category) ?? { bytes: 0, files: 0 };
    c.bytes += entry.bytes;
    c.files += 1;
    categoryMap.set(entry.category, c);
  }

  for (const bucket of monthly) {
    bucket.sharePct = totalBytes > 0 ? Math.round((bucket.bytes / totalBytes) * 1000) / 10 : 0;
  }

  const topMonths = [...monthly]
    .filter((m) => m.bytes > 0)
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 3);

  const topHosters: RankedMetricItem[] = Array.from(hosterMap.entries())
    .map(([name, v]) => ({
      name,
      bytes: v.bytes,
      files: v.files,
      sharePct: totalBytes > 0 ? Math.round((v.bytes / totalBytes) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 5);

  const topCategories: RankedMetricItem[] = Array.from(categoryMap.entries())
    .map(([name, v]) => ({
      name,
      bytes: v.bytes,
      files: v.files,
      sharePct: totalBytes > 0 ? Math.round((v.bytes / totalBytes) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.bytes - a.bytes);

  const persona = computePersona(totalBytes, topCategories[0]);

  return {
    year,
    totalBytes,
    totalFiles: yearLogs.length,
    activeDays: activeDayKeys.size,
    avgSpeedBytesPerSec: yearLogs.length > 0 ? Math.round(speedSum / yearLogs.length) : 0,
    peakSpeedBytesPerSec,
    monthly,
    topMonths,
    peakMonth: topMonths[0] ?? null,
    topHosters,
    topCategories,
    personaTitle: persona.title,
    personaSubtitle: persona.subtitle,
  };
}

export function buildShareCaption(summary: AnnualWrappedSummary): string {
  const totalLabel = formatBytes(summary.totalBytes);
  const peakMonthText = summary.peakMonth
    ? `Mois record : ${summary.peakMonth.label} (${formatBytes(summary.peakMonth.bytes)})`
    : 'Aucune activité enregistrée';
  const topHosterText = summary.topHosters[0]
    ? ` · Top hôte : ${summary.topHosters[0].name}`
    : '';
  const peakSpeedText =
    summary.peakSpeedBytesPerSec > 0
      ? ` · Pointe à ${formatSpeed(summary.peakSpeedBytesPerSec)}`
      : '';

  return `Mon BloodDownloader Wrapped ${summary.year} : ${totalLabel} téléchargés (${summary.totalFiles} transferts). ${peakMonthText}${topHosterText}${peakSpeedText}. #BloodDownloader #BloodDownloaderWrapped`;
}

export function buildShareLinks(
  summary: AnnualWrappedSummary,
  shareUrl: string,
  customCaption?: string
): SocialShareLink[] {
  const text = (customCaption?.trim() || buildShareCaption(summary)).trim();
  const safeUrl = shareUrl.trim() || 'https://t12lve.github.io/Rdownloader/';
  const encText = encodeURIComponent(text);
  const encUrl = encodeURIComponent(safeUrl);
  const encCombined = encodeURIComponent(`${text}\n${safeUrl}`);
  const encTitle = encodeURIComponent(`Mon BloodDownloader Wrapped ${summary.year} — ${formatBytes(summary.totalBytes)}`);

  return [
    {
      id: 'x',
      label: 'X / Twitter',
      url: `https://twitter.com/intent/tweet?text=${encText}&url=${encUrl}`,
    },
    {
      id: 'bluesky',
      label: 'Bluesky',
      url: `https://bsky.app/intent/compose?text=${encCombined}`,
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      url: `https://www.linkedin.com/feed/?shareActive=true&mini=true&text=${encCombined}`,
    },
    {
      id: 'reddit',
      label: 'Reddit',
      url: `https://www.reddit.com/submit?url=${encUrl}&title=${encTitle}`,
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      url: `https://api.whatsapp.com/send?text=${encCombined}`,
    },
    {
      id: 'telegram',
      label: 'Telegram',
      url: `https://t.me/share/url?url=${encUrl}&text=${encText}`,
    },
    {
      id: 'email',
      label: 'E-mail',
      url: `mailto:?subject=${encTitle}&body=${encCombined}`,
    },
  ];
}

export function exportVolumeLogsCsv(logs: VolumeLogEntry[]): string {
  const header = 'id,date_iso,filename,hoster,category,bytes,avg_speed_bps';
  const rows = logs.map((l) => {
    const safeFile = `"${l.filename.replace(/"/g, '""')}"`;
    const safeHoster = `"${l.hosterName.replace(/"/g, '""')}"`;
    const safeCat = `"${l.category.replace(/"/g, '""')}"`;
    return `${l.id},${new Date(l.timestamp).toISOString()},${safeFile},${safeHoster},${safeCat},${l.bytes},${l.avgSpeedBytesPerSec}`;
  });
  return [header, ...rows].join('\n');
}

export function exportVolumeLogsJson(logs: VolumeLogEntry[]): string {
  return JSON.stringify(
    {
      generator: 'BloodDownloader',
      exportedAt: new Date().toISOString(),
      entriesCount: logs.length,
      totalBytes: logs.reduce((acc, l) => acc + l.bytes, 0),
      logs,
    },
    null,
    2
  );
}
