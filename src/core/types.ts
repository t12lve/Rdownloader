export type Priority = 'high' | 'normal' | 'low';

export type DownloadStatus =
  | 'downloading'
  | 'queued'
  | 'paused'
  | 'extracting'
  | 'completed'
  | 'error'
  | 'stopped';

export type FileCategory =
  | 'Archive'
  | 'Image Disque'
  | 'Vidéo'
  | 'Audio'
  | 'Code & Binaires'
  | 'Modèle IA'
  | 'Document'
  | 'Autre';

export type AvailabilityState = 'online' | 'unchecked' | 'mirror_ready' | 'offline';

export type OsPlatform = 'windows' | 'linux' | 'macos';

export type AppView =
  | 'downloads'
  | 'linkgrabber'
  | 'analytics'
  | 'packagizer'
  | 'hosters'
  | 'mcp'
  | 'rust-native'
  | 'landing'
  | 'settings';

export type HosterCategory =
  | 'Hébergeurs de fichiers'
  | 'Cloud & Stockage'
  | 'Vidéo & Streaming'
  | 'Audio & Musique'
  | 'Développement & OS'
  | 'IA & Datasets'
  | 'Débrideurs & Multi-Hôtes'
  | 'Galeries & Images'
  | 'Conteneurs & Pastes';

export interface HosterPlugin {
  id: string;
  name: string;
  domains: string[];
  category: HosterCategory;
  supportsResume: boolean;
  maxChunks: number;
  estimatedSpeedKBps: number;
  supportsDebrid: boolean;
  isDecrypter: boolean;
  enabled: boolean;
  isCustom: boolean;
}

export interface HosterInfo {
  id: string;
  name: string;
  domainPattern: string;
  category?: HosterCategory;
  supportsResume: boolean;
  maxChunks: number;
  estimatedSpeedKBps: number;
  supportsDebrid?: boolean;
  isDecrypter?: boolean;
}

export interface MirrorSource {
  url: string;
  hosterId: string;
  hosterName: string;
  status: AvailabilityState;
}

export interface ChunkProgress {
  index: number;
  startByte: number;
  endByte: number;
  downloadedBytes: number;
}

export interface DownloadItem {
  id: string;
  filename: string;
  url: string;
  hosterId: string;
  hosterName: string;
  category: FileCategory;
  sizeBytes: number;
  downloadedBytes: number;
  speedBytesPerSec: number;
  status: DownloadStatus;
  priority: Priority;
  chunks: number;
  chunkProgress: number[]; // 0..1 per active chunk
  mirrors: MirrorSource[];
  activeMirrorIndex: number;
  sha256?: string;
  verifyChecksum: boolean;
  isArchivePart: boolean;
  archiveGroupKey?: string;
  archivePartNumber?: number;
  errorMessage?: string;
  addedAt: number;
  completedAt?: number;
}

export interface DownloadPackage {
  id: string;
  name: string;
  destinationDir: string;
  priority: Priority;
  autoExtract: boolean;
  extracted: boolean;
  expanded: boolean;
  matchedRules: string[];
  createdAt: number;
  items: DownloadItem[];
}

export interface PackagizerRule {
  id: string;
  name: string;
  enabled: boolean;
  matchDomain: string; // comma-separated or substring, empty = any
  matchExtension: string; // comma-separated without dots e.g. "iso,img,dmg"
  matchFilenamePattern: string; // case-insensitive substring or regex
  onlyArchives: boolean;
  actionSubfolder: string; // appended to base dir e.g. "Systèmes"
  actionPriority: Priority | 'keep';
  actionAutoExtract: boolean;
  actionVerifySha256: boolean;
  actionIgnore: boolean;
}

export interface StagedLinkItem {
  id: string;
  filename: string;
  url: string;
  cleanedUrl: string;
  hosterId: string;
  hosterName: string;
  category: FileCategory;
  estimatedSizeBytes: number;
  availability: AvailabilityState;
  mirrors: MirrorSource[];
  isArchivePart: boolean;
  archiveGroupKey?: string;
  archivePartNumber?: number;
  priority: Priority;
  verifyChecksum: boolean;
  matchedRules: string[];
  selected: boolean;
  ignoredByRule?: string;
}

export interface StagedPackage {
  id: string;
  name: string;
  destinationDir: string;
  priority: Priority;
  autoExtract: boolean;
  expanded: boolean;
  selected: boolean;
  matchedRules: string[];
  items: StagedLinkItem[];
}

export interface LinkAnalysisReport {
  rawUrlCount: number;
  uniqueFilesCount: number;
  exactDuplicatesRemoved: number;
  mirrorsMerged: number;
  ignoredByRulesCount: number;
  trackingParamsStripped: number;
  packages: StagedPackage[];
  ignoredItems: StagedLinkItem[];
}

export interface AppSettings {
  platform: OsPlatform;
  baseDownloadDir: string;
  maxConcurrentDownloads: number;
  maxChunksPerFile: number;
  speedLimitKBps: number; // 0 = unlimited
  clipboardMonitoring: boolean;
  preventSleep: boolean;
  preventSleepOnlyWhileDownloading: boolean;
  associatedExtensions: string[];
  autoExtractArchives: boolean;
  autoMergeMirrors: boolean;
  autoStartGrabbedLinks: boolean;
  verifyChecksumsByDefault: boolean;
  theme: 'light' | 'dark';
  language: import('./i18n').LanguageCode;
}
