import { BUILTIN_HOSTER_PLUGINS } from './hosterRegistry';
import type {
  AppSettings,
  DownloadPackage,
  FileCategory,
  HosterInfo,
  HosterPlugin,
  LinkAnalysisReport,
  MirrorSource,
  PackagizerRule,
  Priority,
  StagedLinkItem,
  StagedPackage,
} from './types';

export const HOSTERS: HosterInfo[] = BUILTIN_HOSTER_PLUGINS.map((p) => ({
  id: p.id,
  name: p.name,
  domainPattern: p.domains[0] ?? '',
  category: p.category,
  supportsResume: p.supportsResume,
  maxChunks: p.maxChunks,
  estimatedSpeedKBps: p.estimatedSpeedKBps,
  supportsDebrid: p.supportsDebrid,
  isDecrypter: p.isDecrypter,
}));

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
  'gclid',
  'dclid',
  'msclkid',
  'mc_cid',
  'mc_eid',
  'ref',
  'ref_src',
  'si',
  'feature',
]);

const URL_REGEX = /\b(?:https?|ftp):\/\/[^\s<>"{}|\\^`[\]()']+[^\s<>"{}|\\^`[\]()'.,;:!?]/gi;

export function extractRawUrls(input: string): string[] {
  if (!input || !input.trim()) return [];
  const matches = input.match(URL_REGEX) ?? [];
  return matches.map((raw) => raw.replace(/[),.;:!?]+$/, ''));
}

export function cleanTrackingParams(rawUrl: string): { cleanedUrl: string; strippedCount: number } {
  try {
    const parsed = new URL(rawUrl);
    let strippedCount = 0;
    const keys = Array.from(parsed.searchParams.keys());
    for (const key of keys) {
      if (TRACKING_PARAMS.has(key.toLowerCase()) || key.toLowerCase().startsWith('utm_')) {
        parsed.searchParams.delete(key);
        strippedCount += 1;
      }
    }
    // Canonicalize query serialization so valueless params (?id) match consistently before/after deletion
    if (parsed.search) {
      parsed.search = parsed.searchParams.toString();
    }
    return { cleanedUrl: parsed.toString(), strippedCount };
  } catch {
    return { cleanedUrl: rawUrl, strippedCount: 0 };
  }
}

export function detectHoster(urlStr: string, customRegistry?: HosterPlugin[]): HosterInfo {
  const plugins = customRegistry ?? BUILTIN_HOSTER_PLUGINS;
  try {
    const parsed = new URL(urlStr);
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
    for (const plugin of plugins) {
      if (!plugin.enabled) continue;
      for (const domain of plugin.domains) {
        const d = domain.toLowerCase();
        if (hostname === d || hostname.endsWith(`.${d}`)) {
          return {
            id: plugin.id,
            name: plugin.name,
            domainPattern: d,
            category: plugin.category,
            supportsResume: plugin.supportsResume,
            maxChunks: plugin.maxChunks,
            estimatedSpeedKBps: plugin.estimatedSpeedKBps,
            supportsDebrid: plugin.supportsDebrid,
            isDecrypter: plugin.isDecrypter,
          };
        }
      }
    }
    return {
      id: `direct_${hostname.replace(/[^a-z0-9]/g, '_')}`,
      name: hostname || 'Direct HTTP',
      domainPattern: hostname,
      category: 'Hébergeurs de fichiers',
      supportsResume: true,
      maxChunks: 8,
      estimatedSpeedKBps: 13500,
      supportsDebrid: false,
      isDecrypter: false,
    };
  } catch {
    return {
      id: 'direct_http',
      name: 'Direct HTTP',
      domainPattern: '',
      category: 'Hébergeurs de fichiers',
      supportsResume: true,
      maxChunks: 4,
      estimatedSpeedKBps: 8000,
      supportsDebrid: false,
      isDecrypter: false,
    };
  }
}

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function extractFilenameFromUrl(urlStr: string, hoster: HosterInfo): string {
  try {
    const parsed = new URL(urlStr);
    const queryFilename =
      parsed.searchParams.get('filename') ||
      parsed.searchParams.get('file') ||
      parsed.searchParams.get('name');
    if (queryFilename && queryFilename.trim().length > 0) {
      return sanitizeFilename(safeDecodeURIComponent(queryFilename));
    }

    if (hoster.id === 'youtube' || hoster.id === 'youtu_be') {
      const videoId = parsed.searchParams.get('v') || parsed.pathname.split('/').filter(Boolean).pop() || 'video';
      return sanitizeFilename(`YouTube_${videoId}_1080p.mp4`);
    }

    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length > 0) {
      const last = safeDecodeURIComponent(segments[segments.length - 1]);
      if (last.includes('.') && last.length > 2) {
        return sanitizeFilename(last);
      }
      if (segments.length >= 2) {
        return sanitizeFilename(`${safeDecodeURIComponent(segments[segments.length - 2])}_${last}.bin`);
      }
      return sanitizeFilename(`${last}.bin`);
    }

    return sanitizeFilename(`${hoster.name.replace(/\s+/g, '_')}_download.bin`);
  } catch {
    return 'fichier_sans_nom.bin';
  }
}

export function sanitizeFilename(name: string): string {
  return name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getFileExtension(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.tar.gz')) return 'tar.gz';
  if (lower.endsWith('.tar.xz')) return 'tar.xz';
  if (lower.endsWith('.tar.zst')) return 'tar.zst';
  const partMatch = lower.match(/\.part\d+\.rar$/);
  if (partMatch) return 'rar';
  const splitZipMatch = lower.match(/\.(7z|zip)\.\d{3}$/);
  if (splitZipMatch) return splitZipMatch[1];
  const idx = lower.lastIndexOf('.');
  return idx >= 0 ? lower.slice(idx + 1) : '';
}

export function detectArchivePart(filename: string): {
  isArchivePart: boolean;
  groupKey?: string;
  partNumber?: number;
} {
  // Pattern 1: Name.part01.rar / Name.part2.rar
  const rarPart = filename.match(/^(.+?)\.part(\d+)\.rar$/i);
  if (rarPart) {
    return {
      isArchivePart: true,
      groupKey: normalizePackageName(rarPart[1]),
      partNumber: parseInt(rarPart[2], 10),
    };
  }

  // Pattern 2: Name.7z.001 / Name.zip.002 / Name.tar.001
  const splitNumeric = filename.match(/^(.+?)\.(?:7z|zip|tar|rar)\.(\d{2,3})$/i);
  if (splitNumeric) {
    return {
      isArchivePart: true,
      groupKey: normalizePackageName(splitNumeric[1]),
      partNumber: parseInt(splitNumeric[2], 10),
    };
  }

  // Pattern 3: Legacy RAR volumes Name.r00, Name.r01
  const legacyRar = filename.match(/^(.+?)\.r(\d{2})$/i);
  if (legacyRar) {
    return {
      isArchivePart: true,
      groupKey: normalizePackageName(legacyRar[1]),
      partNumber: parseInt(legacyRar[2], 10) + 1,
    };
  }

  return { isArchivePart: false };
}

export function categorizeFile(filename: string, isArchivePart: boolean): FileCategory {
  if (isArchivePart) return 'Archive';
  const ext = getFileExtension(filename);
  if (['zip', 'rar', '7z', 'tar', 'gz', 'tar.gz', 'tar.xz', 'tar.zst', 'bz2', 'xz', 'zst'].includes(ext)) {
    return 'Archive';
  }
  if (['iso', 'img', 'dmg', 'vhd', 'vmdk', 'qcow2'].includes(ext)) {
    return 'Image Disque';
  }
  if (['mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v'].includes(ext)) {
    return 'Vidéo';
  }
  if (['flac', 'mp3', 'wav', 'ogg', 'opus', 'aac', 'm4a'].includes(ext)) {
    return 'Audio';
  }
  if (['gguf', 'safetensors', 'onnx', 'pt', 'pth', 'bin', 'ckpt'].includes(ext)) {
    return 'Modèle IA';
  }
  if (['exe', 'msi', 'deb', 'rpm', 'appimage', 'pkg', 'rs', 'toml', 'js', 'ts', 'wasm', 'apk'].includes(ext)) {
    return 'Code & Binaires';
  }
  if (['pdf', 'epub', 'docx', 'xlsx', 'md', 'txt', 'csv', 'json', 'nfo', 'sfv', 'sha256'].includes(ext)) {
    return 'Document';
  }
  return 'Autre';
}

export function normalizePackageName(raw: string): string {
  return raw
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function inferPackageGroupKey(urlStr: string, filename: string, archiveInfo: ReturnType<typeof detectArchivePart>): string {
  if (archiveInfo.isArchivePart && archiveInfo.groupKey) {
    return archiveInfo.groupKey;
  }

  // Group multi-OS binaries from the same release (e.g. app-v1.4.0-windows-x64.msi, app-v1.4.0-linux.AppImage)
  const releaseStrip = filename
    .replace(/[-_.]?(windows|win64|win32|linux|macos|darwin|osx|x86_64|amd64|arm64|aarch64|x64|universal)[-_.]?/gi, ' ')
    .replace(/\.(exe|msi|dmg|pkg|deb|rpm|appimage|tar\.gz|tar\.xz|zip|7z|sha256|asc)$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (releaseStrip.length >= 4 && releaseStrip !== filename.replace(/\.[^.]+$/, '')) {
    return normalizePackageName(releaseStrip);
  }

  try {
    const parsed = new URL(urlStr);
    const segments = parsed.pathname.split('/').filter(Boolean);
    // GitHub releases: /owner/repo/releases/download/tag/file
    if (parsed.hostname.includes('github.com') && segments.length >= 5 && segments[2] === 'releases') {
      return `${segments[1]} ${segments[4]}`;
    }
    // HuggingFace: /org/model/resolve/main/file
    if (parsed.hostname.includes('huggingface.co') && segments.length >= 2) {
      return `${segments[0]} / ${segments[1]}`;
    }
    // Archive.org: /download/identifier/file
    if (parsed.hostname.includes('archive.org') && segments.length >= 2 && segments[0] === 'download') {
      return normalizePackageName(segments[1]);
    }
  } catch {
    // ignore URL parse error
  }

  // Fallback to filename without extension
  const baseName = filename.replace(/\.(tar\.gz|tar\.xz|tar\.zst|[^.]+)$/i, '');
  return normalizePackageName(baseName) || 'Paquet sans nom';
}

/** Deterministic realistic size estimate based on filename/category when offline or CORS-restricted */
export function estimateFileSizeBytes(filename: string, category: FileCategory, isArchivePart: boolean): number {
  let hash = 0;
  for (let i = 0; i < filename.length; i++) {
    hash = (hash * 31 + filename.charCodeAt(i)) >>> 0;
  }
  const jitter = (hash % 100) / 100; // 0..0.99

  if (isArchivePart) {
    // Multi-part archives are usually uniform split volumes (e.g., 500 MB or 1 GB)
    return Math.round((450 + (hash % 3) * 150) * 1024 * 1024);
  }

  switch (category) {
    case 'Image Disque':
      return Math.round((1.4 + jitter * 3.8) * 1024 * 1024 * 1024);
    case 'Modèle IA':
      return Math.round((2.2 + jitter * 4.5) * 1024 * 1024 * 1024);
    case 'Vidéo':
      return Math.round((320 + jitter * 1400) * 1024 * 1024);
    case 'Archive':
      return Math.round((120 + jitter * 860) * 1024 * 1024);
    case 'Code & Binaires':
      return Math.round((18 + jitter * 145) * 1024 * 1024);
    case 'Audio':
      return Math.round((24 + jitter * 68) * 1024 * 1024);
    case 'Document':
      return Math.round((0.4 + jitter * 14) * 1024 * 1024);
    default:
      return Math.round((35 + jitter * 220) * 1024 * 1024);
  }
}

export function joinOsPath(baseDir: string, subfolder: string, platform: AppSettings['platform']): string {
  const sep = platform === 'windows' ? '\\' : '/';
  const normalizedBase = baseDir.replace(/[\\/]+$/, '');
  const cleanSub = subfolder
    .replace(/^[\\/]+|[\\/]+$/g, '')
    .replace(/[\\/]+/g, sep);
  if (!cleanSub) return normalizedBase;
  return `${normalizedBase}${sep}${cleanSub}`;
}

export interface RuleEvaluationResult {
  matchedRuleNames: string[];
  subfolder: string;
  priority: Priority;
  autoExtract: boolean;
  verifyChecksum: boolean;
  ignored: boolean;
  ignoredByRule?: string;
}

export function evaluatePackagizerRules(
  urlStr: string,
  filename: string,
  isArchivePart: boolean,
  rules: PackagizerRule[],
  defaultVerifyChecksum = false
): RuleEvaluationResult {
  const ext = getFileExtension(filename).toLowerCase();
  const isAnyArchive = isArchivePart || ['zip', 'rar', '7z', 'tar.gz', 'tar.xz', 'tar.zst'].includes(ext);

  let hostname = '';
  try {
    hostname = new URL(urlStr).hostname.toLowerCase();
  } catch {
    hostname = '';
  }

  let subfolder = '';
  let priority: Priority = 'normal';
  let autoExtract = isAnyArchive;
  let verifyChecksum = defaultVerifyChecksum;
  let ignored = false;
  let ignoredByRule: string | undefined;
  const matchedRuleNames: string[] = [];

  for (const rule of rules) {
    if (!rule.enabled) continue;

    // 1. Domain condition
    if (rule.matchDomain.trim()) {
      const domains = rule.matchDomain
        .split(',')
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean);
      const domainOk = domains.some((d) => hostname.includes(d) || urlStr.toLowerCase().includes(d));
      if (!domainOk) continue;
    }

    // 2. Extension condition
    if (rule.matchExtension.trim()) {
      const exts = rule.matchExtension
        .split(',')
        .map((e) => e.trim().toLowerCase().replace(/^\./, ''))
        .filter(Boolean);
      if (!exts.includes(ext)) continue;
    }

    // 3. Filename pattern condition (supports simple substring or regex)
    if (rule.matchFilenamePattern.trim()) {
      const pattern = rule.matchFilenamePattern.trim();
      let matched = false;
      try {
        const regex = new RegExp(pattern, 'i');
        matched = regex.test(filename);
      } catch {
        matched = filename.toLowerCase().includes(pattern.toLowerCase());
      }
      if (!matched) continue;
    }

    // 4. Archive-only condition
    if (rule.onlyArchives && !isAnyArchive) {
      continue;
    }

    // Rule matched!
    matchedRuleNames.push(rule.name);
    if (rule.actionIgnore) {
      ignored = true;
      ignoredByRule = rule.name;
    }
    if (rule.actionSubfolder.trim()) {
      subfolder = rule.actionSubfolder.trim();
    }
    if (rule.actionPriority !== 'keep') {
      priority = rule.actionPriority;
    }
    if (rule.actionAutoExtract) {
      autoExtract = true;
    }
    if (rule.actionVerifySha256) {
      verifyChecksum = true;
    }
  }

  return {
    matchedRuleNames,
    subfolder,
    priority,
    autoExtract,
    verifyChecksum,
    ignored,
    ignoredByRule,
  };
}

/**
 * Core intelligent link analyzer:
 * 1. Extracts URLs from noisy text/HTML/Markdown
 * 2. Strips tracking query params
 * 3. Removes exact duplicate URLs
 * 4. Detects hosters, filenames, multi-part archive volumes
 * 5. Merges cross-hoster identical filenames as Failover Mirrors (when enabled)
 * 6. Runs Packagizer rules for auto-routing, priority, checksums, and filtering
 * 7. Groups into clean named Packages
 */
export function analyzeSmartLinks(
  rawInput: string,
  rules: PackagizerRule[],
  settings: Pick<AppSettings, 'baseDownloadDir' | 'platform' | 'autoMergeMirrors' | 'autoExtractArchives' | 'verifyChecksumsByDefault'>,
  hosters?: HosterPlugin[]
): LinkAnalysisReport {
  const rawUrls = extractRawUrls(rawInput);
  const seenCleanedUrls = new Set<string>();
  let exactDuplicatesRemoved = 0;
  let trackingParamsStripped = 0;
  let mirrorsMerged = 0;

  const byFileKey = new Map<string, StagedLinkItem>();
  const ignoredItems: StagedLinkItem[] = [];
  const itemMeta = new Map<string, { groupKey: string; subfolder: string; autoExtract: boolean }>();

  let indexCounter = 0;

  for (const rawUrl of rawUrls) {
    const { cleanedUrl, strippedCount } = cleanTrackingParams(rawUrl);
    trackingParamsStripped += strippedCount;

    const normalizedKey = cleanedUrl.toLowerCase();
    if (seenCleanedUrls.has(normalizedKey)) {
      exactDuplicatesRemoved += 1;
      continue;
    }
    seenCleanedUrls.add(normalizedKey);

    const hoster = detectHoster(cleanedUrl, hosters);
    const filename = extractFilenameFromUrl(cleanedUrl, hoster);
    const archiveInfo = detectArchivePart(filename);
    const category = categorizeFile(filename, archiveInfo.isArchivePart);
    const ruleResult = evaluatePackagizerRules(
      cleanedUrl,
      filename,
      archiveInfo.isArchivePart,
      rules,
      settings.verifyChecksumsByDefault
    );

    const mirrorEntry: MirrorSource = {
      url: cleanedUrl,
      hosterId: hoster.id,
      hosterName: hoster.name,
      status: 'online',
    };

    if (ruleResult.ignored) {
      ignoredItems.push({
        id: `ign_${indexCounter++}`,
        filename,
        url: rawUrl,
        cleanedUrl,
        hosterId: hoster.id,
        hosterName: hoster.name,
        category,
        estimatedSizeBytes: estimateFileSizeBytes(filename, category, archiveInfo.isArchivePart),
        availability: 'online',
        mirrors: [mirrorEntry],
        isArchivePart: archiveInfo.isArchivePart,
        archiveGroupKey: archiveInfo.groupKey,
        archivePartNumber: archiveInfo.partNumber,
        priority: ruleResult.priority,
        verifyChecksum: ruleResult.verifyChecksum,
        matchedRules: ruleResult.matchedRuleNames,
        selected: false,
        ignoredByRule: ruleResult.ignoredByRule,
      });
      continue;
    }

    const dedupeKey = settings.autoMergeMirrors ? filename.toLowerCase() : `${filename.toLowerCase()}__${indexCounter}`;
    const existing = byFileKey.get(dedupeKey);

    if (existing && settings.autoMergeMirrors) {
      // Same filename from a different hoster/URL -> attach as failover mirror!
      existing.mirrors.push(mirrorEntry);
      existing.availability = 'mirror_ready';
      mirrorsMerged += 1;
      continue;
    }

    const id = `stg_${indexCounter++}`;
    const groupKey = inferPackageGroupKey(cleanedUrl, filename, archiveInfo);
    const item: StagedLinkItem = {
      id,
      filename,
      url: rawUrl,
      cleanedUrl,
      hosterId: hoster.id,
      hosterName: hoster.name,
      category,
      estimatedSizeBytes: estimateFileSizeBytes(filename, category, archiveInfo.isArchivePart),
      availability: 'online',
      mirrors: [mirrorEntry],
      isArchivePart: archiveInfo.isArchivePart,
      archiveGroupKey: archiveInfo.groupKey,
      archivePartNumber: archiveInfo.partNumber,
      priority: ruleResult.priority,
      verifyChecksum: ruleResult.verifyChecksum,
      matchedRules: ruleResult.matchedRuleNames,
      selected: true,
    };

    byFileKey.set(dedupeKey, item);
    itemMeta.set(id, {
      groupKey,
      subfolder: ruleResult.subfolder,
      autoExtract: settings.autoExtractArchives && ruleResult.autoExtract,
    });
  }

  // Group staged items into smart packages
  const packageMap = new Map<string, StagedPackage>();
  let pkgIndex = 0;

  for (const item of byFileKey.values()) {
    const meta = itemMeta.get(item.id)!;
    const pkgKey = `${meta.groupKey.toLowerCase()}::${meta.subfolder.toLowerCase()}`;
    let pkg = packageMap.get(pkgKey);
    if (!pkg) {
      const destSub = meta.subfolder ? joinOsPath(meta.subfolder, meta.groupKey, settings.platform) : meta.groupKey;
      pkg = {
        id: `spkg_${pkgIndex++}`,
        name: meta.groupKey,
        destinationDir: joinOsPath(settings.baseDownloadDir, destSub, settings.platform),
        priority: item.priority,
        autoExtract: meta.autoExtract,
        expanded: true,
        selected: true,
        matchedRules: [...item.matchedRules],
        items: [],
      };
      packageMap.set(pkgKey, pkg);
    }

    pkg.items.push(item);
    if (item.priority === 'high') pkg.priority = 'high';
    if (meta.autoExtract) pkg.autoExtract = true;
    for (const r of item.matchedRules) {
      if (!pkg.matchedRules.includes(r)) pkg.matchedRules.push(r);
    }
  }

  // Sort multi-part archives numerically inside each package
  const packages = Array.from(packageMap.values()).map((pkg) => ({
    ...pkg,
    items: [...pkg.items].sort((a, b) => {
      if (a.archivePartNumber !== undefined && b.archivePartNumber !== undefined) {
        return a.archivePartNumber - b.archivePartNumber;
      }
      return a.filename.localeCompare(b.filename);
    }),
  }));

  return {
    rawUrlCount: rawUrls.length,
    uniqueFilesCount: byFileKey.size,
    exactDuplicatesRemoved,
    mirrorsMerged,
    ignoredByRulesCount: ignoredItems.length,
    trackingParamsStripped,
    packages,
    ignoredItems,
  };
}

export function convertStagedPackagesToDownloads(
  stagedPackages: StagedPackage[],
  maxChunksPerFile: number,
  autoStart: boolean,
  hosters?: HosterPlugin[]
): DownloadPackage[] {
  const now = Date.now();
  const result: DownloadPackage[] = [];

  for (let pIdx = 0; pIdx < stagedPackages.length; pIdx++) {
    const sp = stagedPackages[pIdx];
    const selectedItems = sp.items.filter((it) => it.selected);
    if (selectedItems.length === 0) continue;

    result.push({
      id: `pkg_${now}_${pIdx}`,
      name: sp.name,
      destinationDir: sp.destinationDir,
      priority: sp.priority,
      autoExtract: sp.autoExtract,
      extracted: false,
      expanded: true,
      matchedRules: [...sp.matchedRules],
      createdAt: now,
      items: selectedItems.map((it, idx) => {
        const hoster = detectHoster(it.cleanedUrl, hosters);
        const chunks = Math.max(1, Math.min(maxChunksPerFile, hoster.maxChunks));
        return {
          id: `dl_${now}_${pIdx}_${idx}`,
          filename: it.filename,
          url: it.cleanedUrl,
          hosterId: it.hosterId,
          hosterName: it.hosterName,
          category: it.category,
          sizeBytes: it.estimatedSizeBytes,
          downloadedBytes: 0,
          speedBytesPerSec: 0,
          status: autoStart ? 'queued' : 'paused',
          priority: it.priority,
          chunks,
          chunkProgress: Array.from({ length: chunks }, () => 0),
          mirrors: [...it.mirrors],
          activeMirrorIndex: 0,
          verifyChecksum: it.verifyChecksum,
          isArchivePart: it.isArchivePart,
          archiveGroupKey: it.archiveGroupKey,
          archivePartNumber: it.archivePartNumber,
          addedAt: now,
        };
      }),
    });
  }

  return result;
}
