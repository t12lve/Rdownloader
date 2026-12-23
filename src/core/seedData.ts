import type { AppSettings, DownloadPackage, PackagizerRule } from './types';

export const DEFAULT_SETTINGS: AppSettings = {
  platform: 'linux',
  baseDownloadDir: '~/Téléchargements/BloodDownloader',
  maxConcurrentDownloads: 3,
  maxChunksPerFile: 8,
  speedLimitKBps: 0,
  clipboardMonitoring: true,
  preventSleep: false,
  preventSleepOnlyWhileDownloading: true,
  associatedExtensions: ['.dlc', '.ccf', '.rsdf', '.crawljob', '.jdc', '.metalink', '.meta4'],
  autoExtractArchives: true,
  autoMergeMirrors: true,
  autoStartGrabbedLinks: true,
  verifyChecksumsByDefault: true,
  theme: 'dark',
  language: 'fr',
};

export const OS_PRESET_PATHS: Record<AppSettings['platform'], string> = {
  windows: 'C:\\Users\\Alex\\Downloads\\BloodDownloader',
  linux: '~/Téléchargements/BloodDownloader',
  macos: '/Users/alex/Downloads/BloodDownloader',
};

export const DEFAULT_PACKAGIZER_RULES: PackagizerRule[] = [
  {
    id: 'rule_iso_systems',
    name: 'Images ISO & Systèmes',
    enabled: true,
    matchDomain: '',
    matchExtension: 'iso,img,dmg',
    matchFilenamePattern: '',
    onlyArchives: false,
    actionSubfolder: 'Systèmes',
    actionPriority: 'high',
    actionAutoExtract: false,
    actionVerifySha256: true,
    actionIgnore: false,
  },
  {
    id: 'rule_archives_extract',
    name: 'Archives multi-parties → Extraction auto',
    enabled: true,
    matchDomain: '',
    matchExtension: 'rar,7z,zip',
    matchFilenamePattern: '',
    onlyArchives: true,
    actionSubfolder: 'Archives',
    actionPriority: 'normal',
    actionAutoExtract: true,
    actionVerifySha256: false,
    actionIgnore: false,
  },
  {
    id: 'rule_github_dev',
    name: 'Releases GitHub & Blood Toolchain',
    enabled: true,
    matchDomain: 'github.com,rust-lang.org',
    matchExtension: '',
    matchFilenamePattern: '',
    onlyArchives: false,
    actionSubfolder: 'Développement',
    actionPriority: 'high',
    actionAutoExtract: true,
    actionVerifySha256: true,
    actionIgnore: false,
  },
  {
    id: 'rule_ai_models',
    name: 'Modèles IA (GGUF / Safetensors)',
    enabled: true,
    matchDomain: 'huggingface.co',
    matchExtension: 'gguf,safetensors,onnx',
    matchFilenamePattern: '',
    onlyArchives: false,
    actionSubfolder: 'Modèles_IA',
    actionPriority: 'normal',
    actionAutoExtract: false,
    actionVerifySha256: true,
    actionIgnore: false,
  },
  {
    id: 'rule_ignore_junk',
    name: 'Ignorer fichiers NFO et publicités',
    enabled: true,
    matchDomain: '',
    matchExtension: 'nfo,url,txt',
    matchFilenamePattern: '(readme|sample|pub|promo|\\.nfo$)',
    onlyArchives: false,
    actionSubfolder: '',
    actionPriority: 'keep',
    actionAutoExtract: false,
    actionVerifySha256: false,
    actionIgnore: true,
  },
];

export const INITIAL_DOWNLOAD_PACKAGES: DownloadPackage[] = [
  {
    id: 'pkg_seed_ubuntu',
    name: 'Ubuntu 26.04 LTS Desktop',
    destinationDir: '~/Téléchargements/BloodDownloader/Systèmes/Ubuntu 26.04 LTS',
    priority: 'high',
    autoExtract: false,
    extracted: false,
    expanded: true,
    matchedRules: ['Images ISO & Systèmes'],
    createdAt: Date.now() - 180_000,
    items: [
      {
        id: 'dl_seed_ubuntu_iso',
        filename: 'ubuntu-26.04-desktop-amd64.iso',
        url: 'https://releases.ubuntu.com/26.04/ubuntu-26.04-desktop-amd64.iso',
        hosterId: 'ubuntu',
        hosterName: 'Ubuntu Mirrors',
        category: 'Image Disque',
        sizeBytes: 3_420_000_000,
        downloadedBytes: 1_940_000_000,
        speedBytesPerSec: 24_800_000,
        status: 'downloading',
        priority: 'high',
        chunks: 8,
        chunkProgress: [0.62, 0.54, 0.59, 0.56, 0.58, 0.52, 0.61, 0.55],
        mirrors: [
          {
            url: 'https://releases.ubuntu.com/26.04/ubuntu-26.04-desktop-amd64.iso',
            hosterId: 'ubuntu',
            hosterName: 'Ubuntu Mirrors',
            status: 'online',
          },
          {
            url: 'https://archive.org/download/ubuntu-26.04/ubuntu-26.04-desktop-amd64.iso',
            hosterId: 'archive',
            hosterName: 'Archive.org',
            status: 'mirror_ready',
          },
        ],
        activeMirrorIndex: 0,
        verifyChecksum: true,
        isArchivePart: false,
        addedAt: Date.now() - 180_000,
      },
      {
        id: 'dl_seed_ubuntu_sha',
        filename: 'SHA256SUMS.gpg',
        url: 'https://releases.ubuntu.com/26.04/SHA256SUMS.gpg',
        hosterId: 'ubuntu',
        hosterName: 'Ubuntu Mirrors',
        category: 'Document',
        sizeBytes: 833_000,
        downloadedBytes: 833_000,
        speedBytesPerSec: 0,
        status: 'completed',
        priority: 'high',
        chunks: 1,
        chunkProgress: [1],
        mirrors: [
          {
            url: 'https://releases.ubuntu.com/26.04/SHA256SUMS.gpg',
            hosterId: 'ubuntu',
            hosterName: 'Ubuntu Mirrors',
            status: 'online',
          },
        ],
        activeMirrorIndex: 0,
        sha256: '4f9b7c82a10d3e8f61b4c2d5e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8',
        verifyChecksum: true,
        isArchivePart: false,
        addedAt: Date.now() - 179_000,
        completedAt: Date.now() - 165_000,
      },
    ],
  },
  {
    id: 'pkg_seed_blender',
    name: 'Blender 4.4 Studio Assets',
    destinationDir: '~/Téléchargements/BloodDownloader/Archives/Blender 4.4 Studio Assets',
    priority: 'normal',
    autoExtract: true,
    extracted: false,
    expanded: true,
    matchedRules: ['Archives multi-parties → Extraction auto'],
    createdAt: Date.now() - 120_000,
    items: [
      {
        id: 'dl_seed_blender_p1',
        filename: 'Blender_4.4_Studio_Assets.part1.rar',
        url: 'https://1fichier.com/?k9x2a8m4p1&filename=Blender_4.4_Studio_Assets.part1.rar',
        hosterId: '1fichier',
        hosterName: '1Fichier',
        category: 'Archive',
        sizeBytes: 640_000_000,
        downloadedBytes: 410_000_000,
        speedBytesPerSec: 12_400_000,
        status: 'downloading',
        priority: 'normal',
        chunks: 6,
        chunkProgress: [0.68, 0.62, 0.65, 0.61, 0.66, 0.63],
        mirrors: [
          {
            url: 'https://1fichier.com/?k9x2a8m4p1&filename=Blender_4.4_Studio_Assets.part1.rar',
            hosterId: '1fichier',
            hosterName: '1Fichier',
            status: 'online',
          },
          {
            url: 'https://gofile.io/d/bl44/Blender_4.4_Studio_Assets.part1.rar',
            hosterId: 'gofile',
            hosterName: 'Gofile',
            status: 'mirror_ready',
          },
        ],
        activeMirrorIndex: 0,
        verifyChecksum: false,
        isArchivePart: true,
        archiveGroupKey: 'Blender 4.4 Studio Assets',
        archivePartNumber: 1,
        addedAt: Date.now() - 120_000,
      },
      {
        id: 'dl_seed_blender_p2',
        filename: 'Blender_4.4_Studio_Assets.part2.rar',
        url: 'https://1fichier.com/?k9x2a8m4p2&filename=Blender_4.4_Studio_Assets.part2.rar',
        hosterId: '1fichier',
        hosterName: '1Fichier',
        category: 'Archive',
        sizeBytes: 640_000_000,
        downloadedBytes: 0,
        speedBytesPerSec: 0,
        status: 'queued',
        priority: 'normal',
        chunks: 6,
        chunkProgress: [0, 0, 0, 0, 0, 0],
        mirrors: [
          {
            url: 'https://1fichier.com/?k9x2a8m4p2&filename=Blender_4.4_Studio_Assets.part2.rar',
            hosterId: '1fichier',
            hosterName: '1Fichier',
            status: 'online',
          },
          {
            url: 'https://gofile.io/d/bl44/Blender_4.4_Studio_Assets.part2.rar',
            hosterId: 'gofile',
            hosterName: 'Gofile',
            status: 'mirror_ready',
          },
        ],
        activeMirrorIndex: 0,
        verifyChecksum: false,
        isArchivePart: true,
        archiveGroupKey: 'Blender 4.4 Studio Assets',
        archivePartNumber: 2,
        addedAt: Date.now() - 119_000,
      },
    ],
  },
  {
    id: 'pkg_seed_rust',
    name: 'Blood Toolchain 0.0.19',
    destinationDir: '~/Téléchargements/BloodDownloader/Développement/Blood Toolchain 0.0.19',
    priority: 'high',
    autoExtract: true,
    extracted: true,
    expanded: false,
    matchedRules: ['Releases GitHub & Blood Toolchain'],
    createdAt: Date.now() - 360_000,
    items: [
      {
        id: 'dl_seed_rust_linux',
        filename: 'blood-0.0.19-linux-x86_64.tar.gz',
        url: 'https://static.rust-lang.org/dist/blood-0.0.19-linux-x86_64.tar.gz',
        hosterId: 'github',
        hosterName: 'GitHub Releases',
        category: 'Archive',
        sizeBytes: 245_000_000,
        downloadedBytes: 245_000_000,
        speedBytesPerSec: 0,
        status: 'completed',
        priority: 'high',
        chunks: 8,
        chunkProgress: [1, 1, 1, 1, 1, 1, 1, 1],
        mirrors: [
          {
            url: 'https://static.rust-lang.org/dist/blood-0.0.19-linux-x86_64.tar.gz',
            hosterId: 'github',
            hosterName: 'GitHub Releases',
            status: 'online',
          },
        ],
        activeMirrorIndex: 0,
        sha256: '8d2e6f1a904c3b557a8e1102d4f9c0a2e5b7891c340f2a6d8e910b3c4d5e6f70',
        verifyChecksum: true,
        isArchivePart: false,
        addedAt: Date.now() - 360_000,
        completedAt: Date.now() - 300_000,
      },
    ],
  },
  {
    id: 'pkg_seed_mirror_err',
    name: 'Dataset Sentinel-2 Europe',
    destinationDir: '~/Téléchargements/BloodDownloader/Dataset Sentinel-2 Europe',
    priority: 'low',
    autoExtract: false,
    extracted: false,
    expanded: false,
    matchedRules: [],
    createdAt: Date.now() - 95_000,
    items: [
      {
        id: 'dl_seed_sentinel',
        filename: 'sentinel2_europe_2026_mosaic.tar.zst',
        url: 'https://rapidgator.net/file/88912a/sentinel2_europe_2026_mosaic.tar.zst',
        hosterId: 'rapidgator',
        hosterName: 'Rapidgator',
        category: 'Archive',
        sizeBytes: 1_850_000_000,
        downloadedBytes: 215_000_000,
        speedBytesPerSec: 0,
        status: 'error',
        priority: 'low',
        chunks: 4,
        chunkProgress: [0.12, 0.11, 0.13, 0.1],
        mirrors: [
          {
            url: 'https://rapidgator.net/file/88912a/sentinel2_europe_2026_mosaic.tar.zst',
            hosterId: 'rapidgator',
            hosterName: 'Rapidgator',
            status: 'offline',
          },
          {
            url: 'https://archive.org/download/sentinel2-eu/sentinel2_europe_2026_mosaic.tar.zst',
            hosterId: 'archive',
            hosterName: 'Archive.org',
            status: 'mirror_ready',
          },
        ],
        activeMirrorIndex: 0,
        verifyChecksum: true,
        isArchivePart: false,
        errorMessage: 'Limite de débit atteinte sur Rapidgator — miroir Archive.org prêt',
        addedAt: Date.now() - 95_000,
      },
    ],
  },
];

export interface SampleLinkBatch {
  id: string;
  label: string;
  description: string;
  content: string;
}

export const SAMPLE_LINK_BATCHES: SampleLinkBatch[] = [
  {
    id: 'multi_part_mirrors',
    label: 'Archive multi-parties + Miroirs + Doublons',
    description: 'Texte brut avec 3 volumes RAR, miroirs Gofile/1Fichier, doublons et .nfo à ignorer',
    content: `--- Pack Montage 4K OpenMovie (Miroirs 1Fichier + Gofile) ---
Partie 1 : https://1fichier.com/?abc111&filename=OpenMovie_4K_Master.part1.rar&utm_source=forum&fbclid=xyz99
Partie 2 : https://1fichier.com/?abc222&filename=OpenMovie_4K_Master.part2.rar&utm_medium=share
Partie 3 : https://1fichier.com/?abc333&filename=OpenMovie_4K_Master.part3.rar

# Miroirs de secours (mêmes fichiers sur Gofile)
https://gofile.io/d/open4k/OpenMovie_4K_Master.part1.rar
https://gofile.io/d/open4k/OpenMovie_4K_Master.part2.rar
https://gofile.io/d/open4k/OpenMovie_4K_Master.part3.rar

# Doublon exact + fichier pub .nfo filtré par Packagizer
https://1fichier.com/?abc111&filename=OpenMovie_4K_Master.part1.rar
https://gofile.io/d/open4k/readme_promo.nfo`,
  },
  {
    id: 'github_cross_os',
    label: 'Release GitHub multi-OS + Modèle IA',
    description: 'Binaires Windows/Linux/macOS regroupés + poids GGUF routés vers Modèles_IA',
    content: `Téléchargements officiels Zed Editor v0.180 :
- Windows : https://github.com/zed-industries/zed/releases/download/v0.180.0/zed-v0.180.0-windows-x86_64.msi?ref=homepage
- Linux : https://github.com/zed-industries/zed/releases/download/v0.180.0/zed-v0.180.0-linux-x86_64.tar.gz
- macOS : https://github.com/zed-industries/zed/releases/download/v0.180.0/zed-v0.180.0-macos-aarch64.dmg

Modèle local quantization Q4 :
https://huggingface.co/bartowski/Qwen2.5-Coder-7B-GGUF/resolve/main/Qwen2.5-Coder-7B-Instruct-Q4_K_M.gguf?utm_campaign=local`,
  },
  {
    id: 'linux_isos',
    label: 'Images ISO Linux + Archive.org',
    description: 'Routage automatique vers Systèmes en priorité Haute avec SHA-256 activé',
    content: `https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-13.0.0-amd64-netinst.iso
https://releases.ubuntu.com/26.04/ubuntu-26.04-live-server-amd64.iso
https://archive.org/download/debian-13/debian-13.0.0-amd64-netinst.iso`,
  },
];
