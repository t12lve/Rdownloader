import type { HosterCategory, HosterPlugin } from './types';

export const HOSTER_CATEGORIES: HosterCategory[] = [
  'Hébergeurs de fichiers',
  'Cloud & Stockage',
  'Vidéo & Streaming',
  'Audio & Musique',
  'Développement & OS',
  'IA & Datasets',
  'Débrideurs & Multi-Hôtes',
  'Galeries & Images',
  'Conteneurs & Pastes',
];

type RawHosterTuple = [
  id: string,
  name: string,
  domains: string[],
  category: HosterCategory,
  supportsResume: boolean,
  maxChunks: number,
  estimatedSpeedKBps: number,
  supportsDebrid: boolean,
  isDecrypter?: boolean,
];

const RAW_HOSTERS: RawHosterTuple[] = [
  // --- Hébergeurs de fichiers (File Hosters / OCH — cœur JDownloader) ---
  ['1fichier', '1Fichier', ['1fichier.com', 'alterupload.com', 'cjoint.net', 'desfichiers.com', 'dfichiers.com', 'megadl.fr', 'mesfichiers.org', 'piecejointe.net', 'pjointe.com', 'tenvoi.com'], 'Hébergeurs de fichiers', true, 8, 12800, true],
  ['rapidgator', 'Rapidgator', ['rapidgator.net', 'rg.to'], 'Hébergeurs de fichiers', true, 4, 7200, true],
  ['mega', 'MEGA', ['mega.nz', 'mega.co.nz'], 'Hébergeurs de fichiers', true, 6, 14500, true],
  ['gofile', 'Gofile', ['gofile.io'], 'Hébergeurs de fichiers', true, 8, 16500, false],
  ['mediafire', 'MediaFire', ['mediafire.com', 'mfi.re'], 'Hébergeurs de fichiers', true, 8, 11800, true],
  ['pixeldrain', 'Pixeldrain', ['pixeldrain.com', 'pixeldrain.net'], 'Hébergeurs de fichiers', true, 8, 18000, false],
  ['buzzheavier', 'Buzzheavier', ['buzzheavier.com', 'bzzhr.co', 'fuckingfast.co'], 'Hébergeurs de fichiers', true, 12, 22000, false],
  ['turbobit', 'Turbobit', ['turbobit.net', 'turbobit.pw', 'tbit.to'], 'Hébergeurs de fichiers', true, 4, 5800, true],
  ['nitroflare', 'NitroFlare', ['nitroflare.com', 'nitro.download'], 'Hébergeurs de fichiers', true, 4, 6500, true],
  ['katfile', 'KatFile', ['katfile.com', 'katfile.cloud'], 'Hébergeurs de fichiers', true, 4, 6100, true],
  ['ddownload', 'DDownload', ['ddownload.com', 'ddl.to'], 'Hébergeurs de fichiers', true, 6, 9800, true],
  ['fikper', 'Fikper', ['fikper.com'], 'Hébergeurs de fichiers', true, 6, 9400, true],
  ['uploadgig', 'UploadGig', ['uploadgig.com', 'ufile.io'], 'Hébergeurs de fichiers', true, 4, 6800, true],
  ['keep2share', 'Keep2Share', ['k2s.cc', 'keep2share.cc', 'tezfiles.com'], 'Hébergeurs de fichiers', true, 4, 7600, true],
  ['filejoker', 'FileJoker', ['filejoker.net'], 'Hébergeurs de fichiers', true, 4, 6200, true],
  ['filefactory', 'FileFactory', ['filefactory.com'], 'Hébergeurs de fichiers', true, 4, 7000, true],
  ['hitfile', 'Hitfile', ['hitfile.net', 'hil.to'], 'Hébergeurs de fichiers', true, 4, 5900, true],
  ['mexashare', 'MexaShare', ['mexa.sh', 'mexashare.com'], 'Hébergeurs de fichiers', true, 4, 6400, true],
  ['filecat', 'FileCat', ['filecat.net'], 'Hébergeurs de fichiers', true, 4, 6000, true],
  ['alfafile', 'AlfaFile', ['alfafile.net'], 'Hébergeurs de fichiers', true, 4, 6600, true],
  ['depositfiles', 'DepositFiles', ['depositfiles.com', 'dfiles.eu', 'dfiles.ru'], 'Hébergeurs de fichiers', true, 4, 5200, true],
  ['uploaded_legacy', 'Upstore / Uploaded', ['upstore.net', 'upsto.re'], 'Hébergeurs de fichiers', true, 4, 6100, true],
  ['sendcm', 'Send.cm', ['send.cm', 'send.now'], 'Hébergeurs de fichiers', true, 8, 13400, true],
  ['krakenfiles', 'KrakenFiles', ['krakenfiles.com'], 'Hébergeurs de fichiers', true, 6, 11200, false],
  ['workupload', 'Workupload', ['workupload.com'], 'Hébergeurs de fichiers', true, 6, 10800, false],
  ['bunkr', 'Bunkr', ['bunkr.si', 'bunkr.sk', 'bunkr.cr', 'bunkr.ac'], 'Hébergeurs de fichiers', true, 6, 12000, false],
  ['cyberfile', 'CyberFile', ['cyberfile.me'], 'Hébergeurs de fichiers', true, 6, 10200, false],
  ['filebin', 'Filebin', ['filebin.net'], 'Hébergeurs de fichiers', true, 6, 13000, false],
  ['catbox', 'Catbox / Litterbox', ['catbox.moe', 'files.catbox.moe', 'litterbox.catbox.moe'], 'Hébergeurs de fichiers', true, 6, 14000, false],
  ['uploadhaven', 'UploadHaven', ['uploadhaven.com'], 'Hébergeurs de fichiers', true, 4, 7800, false],
  ['qiwi', 'Qiwi.gg', ['qiwi.gg'], 'Hébergeurs de fichiers', true, 8, 15200, false],
  ['datanodes', 'DataNodes', ['datanodes.to'], 'Hébergeurs de fichiers', true, 6, 11500, true],
  ['vikingfile', 'VikingFile', ['vikingfile.com'], 'Hébergeurs de fichiers', true, 8, 14800, false],
  ['rootz', 'Rootz / Sendspace', ['sendspace.com'], 'Hébergeurs de fichiers', true, 4, 6800, true],
  ['solidfiles', 'Solidfiles', ['solidfiles.com'], 'Hébergeurs de fichiers', true, 4, 7400, false],
  ['zippyshare_mirrors', 'DropAPK / Drop.download', ['drop.download', 'dropapk.to'], 'Hébergeurs de fichiers', true, 4, 7900, true],
  ['filesfly', 'FilesFly / Hexupload', ['hexload.com', 'hexupload.net', 'filesfly.cc'], 'Hébergeurs de fichiers', true, 4, 7500, true],
  ['userscloud', 'UsersCloud / UsersDrive', ['userscloud.com', 'usersdrive.com'], 'Hébergeurs de fichiers', true, 4, 7200, true],
  ['dailyuploads', 'DailyUploads', ['dailyuploads.net'], 'Hébergeurs de fichiers', true, 4, 6500, true],
  ['douploads', 'Uploady / FilePV', ['uploady.io', 'filepv.com'], 'Hébergeurs de fichiers', true, 4, 7100, true],
  ['rapidfileshare', 'RapidFileShare', ['rapidfileshare.net'], 'Hébergeurs de fichiers', true, 4, 6000, true],
  ['flashbit', 'FlashBit / Bowfile', ['bowfile.com', 'flashbit.cc'], 'Hébergeurs de fichiers', true, 4, 6900, true],
  ['wdfiles', 'WDFiles / OxyCloud', ['wdfiles.ru', 'oxy.cloud', 'oxy.st'], 'Hébergeurs de fichiers', true, 4, 6700, false],
  ['terabox', 'TeraBox', ['terabox.com', '1024tera.com', 'teraboxapp.com'], 'Hébergeurs de fichiers', true, 6, 10500, true],
  ['easybytez', 'EasyBytez', ['easybytez.com', 'easybytez.eu'], 'Hébergeurs de fichiers', true, 4, 6400, true],
  ['clicknupload', 'ClicknUpload', ['clicknupload.click', 'clicknupload.space', 'clicknupload.vip'], 'Hébergeurs de fichiers', true, 4, 8200, true],
  ['worldbytez', 'WorldBytez', ['worldbytez.com'], 'Hébergeurs de fichiers', true, 4, 6800, true],
  ['nelion', 'Nelion / Rosefile', ['nelion.me', 'rosefile.net'], 'Hébergeurs de fichiers', true, 4, 6500, true],
  ['filedot', 'FileDot / Frdl', ['filedot.to', 'frdl.to', 'freedl.ink'], 'Hébergeurs de fichiers', true, 4, 7300, true],
  ['swisstransfer', 'SwissTransfer', ['swisstransfer.com'], 'Hébergeurs de fichiers', true, 8, 19500, false],
  ['wetransfer', 'WeTransfer', ['wetransfer.com', 'we.tl'], 'Hébergeurs de fichiers', true, 8, 18400, false],
  ['smash', 'Smash (fromsmash)', ['fromsmash.com'], 'Hébergeurs de fichiers', true, 8, 17200, false],
  ['transfernow', 'TransferNow', ['transfernow.net'], 'Hébergeurs de fichiers', true, 8, 16000, false],
  ['grosfichiers', 'GrosFichiers', ['grosfichiers.com'], 'Hébergeurs de fichiers', true, 6, 13800, false],

  // --- Cloud & Stockage ---
  ['gdrive', 'Google Drive', ['drive.google.com', 'docs.google.com', 'drive.usercontent.google.com'], 'Cloud & Stockage', true, 8, 21000, true],
  ['dropbox', 'Dropbox', ['dropbox.com', 'dl.dropboxusercontent.com'], 'Cloud & Stockage', true, 8, 19000, false],
  ['onedrive', 'Microsoft OneDrive', ['onedrive.live.com', '1drv.ms', 'sharepoint.com'], 'Cloud & Stockage', true, 8, 18500, false],
  ['box', 'Box.com', ['box.com', 'app.box.com'], 'Cloud & Stockage', true, 6, 15200, false],
  ['pcloud', 'pCloud', ['u.pcloud.link', 'e.pcloud.link', 'my.pcloud.com'], 'Cloud & Stockage', true, 8, 16800, false],
  ['icloud', 'iCloud Drive', ['icloud.com'], 'Cloud & Stockage', true, 6, 15400, false],
  ['protondrive', 'Proton Drive', ['drive.proton.me'], 'Cloud & Stockage', true, 6, 14200, false],
  ['kdrive', 'Infomaniak kDrive', ['kdrive.infomaniak.com'], 'Cloud & Stockage', true, 8, 17800, false],
  ['nextcloud', 'Nextcloud / ownCloud', ['nextcloud.com', 'owncloud.org'], 'Cloud & Stockage', true, 8, 16500, false],
  ['yandexdisk', 'Yandex Disk', ['disk.yandex.com', 'disk.yandex.ru', 'yadi.sk'], 'Cloud & Stockage', true, 6, 13500, true],
  ['mailru', 'Cloud Mail.ru', ['cloud.mail.ru'], 'Cloud & Stockage', true, 6, 12800, false],
  ['icedrive', 'Icedrive', ['icedrive.net'], 'Cloud & Stockage', true, 6, 14000, false],
  ['filen', 'Filen.io', ['filen.io'], 'Cloud & Stockage', true, 6, 14600, false],
  ['backblaze', 'Backblaze B2', ['backblazeb2.com', 'f000.backblazeb2.com'], 'Cloud & Stockage', true, 12, 24000, false],
  ['s3', 'Amazon S3 / CloudFront', ['amazonaws.com', 'cloudfront.net'], 'Cloud & Stockage', true, 16, 26500, false],
  ['r2', 'Cloudflare R2', ['r2.dev', 'r2.cloudflarestorage.com'], 'Cloud & Stockage', true, 16, 27000, false],

  // --- Vidéo & Streaming ---
  ['youtube', 'YouTube', ['youtube.com', 'youtu.be', 'music.youtube.com'], 'Vidéo & Streaming', true, 8, 16000, false, true],
  ['vimeo', 'Vimeo', ['vimeo.com', 'player.vimeo.com'], 'Vidéo & Streaming', true, 8, 15200, false],
  ['dailymotion', 'Dailymotion', ['dailymotion.com', 'dai.ly'], 'Vidéo & Streaming', true, 6, 12400, false],
  ['twitch', 'Twitch VOD & Clips', ['twitch.tv', 'clips.twitch.tv'], 'Vidéo & Streaming', true, 8, 17500, false],
  ['tiktok', 'TikTok', ['tiktok.com', 'vm.tiktok.com'], 'Vidéo & Streaming', true, 4, 11000, false],
  ['instagram', 'Instagram', ['instagram.com', 'instagr.am'], 'Vidéo & Streaming', true, 4, 10800, false, true],
  ['x_twitter', 'X / Twitter Media', ['x.com', 'twitter.com', 't.co'], 'Vidéo & Streaming', true, 4, 11500, false, true],
  ['reddit', 'Reddit Video & Media', ['reddit.com', 'v.redd.it', 'i.redd.it'], 'Vidéo & Streaming', true, 4, 11200, false, true],
  ['facebook', 'Facebook Video', ['facebook.com', 'fb.watch'], 'Vidéo & Streaming', true, 6, 12600, false],
  ['arte', 'ARTE.tv Médiathèque', ['arte.tv'], 'Vidéo & Streaming', true, 8, 16400, false],
  ['francetv', 'France.tv', ['france.tv'], 'Vidéo & Streaming', true, 8, 15800, false],
  ['peertube', 'PeerTube / Framatube', ['framatube.org', 'peertube.tv'], 'Vidéo & Streaming', true, 6, 13200, false],
  ['odysee', 'Odysee / LBRY', ['odysee.com'], 'Vidéo & Streaming', true, 6, 13000, false],
  ['rumble', 'Rumble', ['rumble.com'], 'Vidéo & Streaming', true, 6, 12800, false],
  ['bilibili', 'Bilibili', ['bilibili.com', 'b23.tv'], 'Vidéo & Streaming', true, 6, 12200, false],
  ['streamtape', 'Streamtape', ['streamtape.com', 'streamtape.to'], 'Vidéo & Streaming', true, 4, 9600, true],
  ['doodstream', 'DoodStream', ['dood.yt', 'doodstream.com', 'ds2play.com'], 'Vidéo & Streaming', true, 4, 8900, true],
  ['voe', 'VOE.sx', ['voe.sx'], 'Vidéo & Streaming', true, 6, 11400, false],
  ['filemoon', 'FileMoon', ['filemoon.sx', 'filemoon.to'], 'Vidéo & Streaming', true, 4, 9800, false],
  ['mixdrop', 'MixDrop', ['mixdrop.co', 'mixdrop.ag', 'mixdrop.to'], 'Vidéo & Streaming', true, 4, 9400, true],
  ['uqload', 'Uqload', ['uqload.net', 'uqload.to', 'uqload.ws'], 'Vidéo & Streaming', true, 4, 9200, false],
  ['sibnet', 'Sibnet / OK.ru', ['ok.ru', 'video.sibnet.ru'], 'Vidéo & Streaming', true, 6, 11800, false],
  ['vk', 'VK Video', ['vk.com', 'vkvideo.ru'], 'Vidéo & Streaming', true, 6, 12500, false],

  // --- Audio & Musique ---
  ['soundcloud', 'SoundCloud', ['soundcloud.com', 'on.soundcloud.com'], 'Audio & Musique', true, 4, 9800, false, true],
  ['bandcamp', 'Bandcamp', ['bandcamp.com'], 'Audio & Musique', true, 6, 12400, false, true],
  ['mixcloud', 'Mixcloud', ['mixcloud.com'], 'Audio & Musique', true, 4, 9200, false],
  ['audiomack', 'Audiomack', ['audiomack.com'], 'Audio & Musique', true, 4, 9000, false],
  ['freesound', 'Freesound.org', ['freesound.org'], 'Audio & Musique', true, 6, 13000, false],
  ['radiofrance', 'Radio France Podcasts', ['radiofrance.fr'], 'Audio & Musique', true, 6, 14200, false],
  ['jamendo', 'Jamendo Music', ['jamendo.com'], 'Audio & Musique', true, 6, 12800, false],

  // --- Développement & OS ---
  ['github', 'GitHub Releases', ['github.com', 'githubusercontent.com', 'objects.githubusercontent.com'], 'Développement & OS', true, 12, 22400, false],
  ['gitlab', 'GitLab Artifacts', ['gitlab.com'], 'Développement & OS', true, 12, 20800, false],
  ['codeberg', 'Codeberg / Forgejo', ['codeberg.org'], 'Développement & OS', true, 8, 16500, false],
  ['bitbucket', 'Bitbucket Downloads', ['bitbucket.org'], 'Développement & OS', true, 8, 17000, false],
  ['sourceforge', 'SourceForge', ['sourceforge.net', 'downloads.sourceforge.net'], 'Développement & OS', true, 8, 14200, false],
  ['rustlang', 'Rust Forge / Crates', ['static.rust-lang.org', 'crates.io', 'releases.rs'], 'Développement & OS', true, 12, 24000, false],
  ['ubuntu', 'Ubuntu Mirrors', ['releases.ubuntu.com', 'cdimage.ubuntu.com'], 'Développement & OS', true, 16, 28000, false],
  ['debian', 'Debian CD Mirrors', ['cdimage.debian.org', 'deb.debian.org'], 'Développement & OS', true, 16, 26500, false],
  ['fedora', 'Fedora Project', ['download.fedoraproject.org', 'fedoraproject.org'], 'Développement & OS', true, 16, 25500, false],
  ['archlinux', 'Arch Linux Mirrors', ['archlinux.org', 'geo.mirror.pkgbuild.com'], 'Développement & OS', true, 12, 24500, false],
  ['kernelorg', 'Kernel.org', ['cdn.kernel.org', 'kernel.org'], 'Développement & OS', true, 12, 25000, false],
  ['archiveorg', 'Internet Archive', ['archive.org', 'ia800100.us.archive.org'], 'Développement & OS', true, 8, 13800, false, true],
  ['pypi', 'PyPI / Python Files', ['files.pythonhosted.org', 'pypi.org'], 'Développement & OS', true, 12, 23000, false],
  ['npm', 'npm Registry', ['registry.npmjs.org'], 'Développement & OS', true, 12, 23500, false],
  ['dockerhub', 'Docker / GHCR', ['registry-1.docker.io', 'ghcr.io'], 'Développement & OS', true, 12, 22000, false],
  ['nexusmods', 'Nexus Mods', ['nexusmods.com'], 'Développement & OS', true, 6, 13200, false],
  ['modrinth', 'Modrinth', ['modrinth.com', 'cdn.modrinth.com'], 'Développement & OS', true, 8, 19000, false],
  ['curseforge', 'CurseForge', ['curseforge.com', 'edge.forgecdn.net'], 'Développement & OS', true, 8, 17500, false],
  ['itchio', 'itch.io', ['itch.io'], 'Développement & OS', true, 8, 16200, false],

  // --- IA & Datasets ---
  ['huggingface', 'HuggingFace Hub', ['huggingface.co', 'hf.co'], 'IA & Datasets', true, 16, 27500, false, true],
  ['civitai', 'Civitai Models', ['civitai.com'], 'IA & Datasets', true, 12, 21500, false],
  ['kaggle', 'Kaggle Datasets', ['kaggle.com'], 'IA & Datasets', true, 12, 22500, false],
  ['ollama', 'Ollama Registry', ['registry.ollama.ai', 'ollama.com'], 'IA & Datasets', true, 12, 23000, false],
  ['zenodo', 'Zenodo Open Science', ['zenodo.org'], 'IA & Datasets', true, 8, 16800, false],
  ['figshare', 'Figshare Research', ['figshare.com'], 'IA & Datasets', true, 8, 15500, false],

  // --- Débrideurs & Multi-Hôtes ---
  ['realdebrid', 'Real-Debrid', ['real-debrid.com', 'rdeb.io'], 'Débrideurs & Multi-Hôtes', true, 16, 32000, true],
  ['alldebrid', 'AllDebrid', ['alldebrid.com', 'alldebrid.fr'], 'Débrideurs & Multi-Hôtes', true, 16, 31000, true],
  ['debridlink', 'Debrid-Link', ['debrid-link.com', 'debrid-link.fr'], 'Débrideurs & Multi-Hôtes', true, 16, 29500, true],
  ['premiumize', 'Premiumize.me', ['premiumize.me'], 'Débrideurs & Multi-Hôtes', true, 16, 28500, true],
  ['torbox', 'TorBox', ['torbox.app'], 'Débrideurs & Multi-Hôtes', true, 16, 29000, true],
  ['offcloud', 'Offcloud', ['offcloud.com'], 'Débrideurs & Multi-Hôtes', true, 12, 24000, true],
  ['linksnappy', 'LinkSnappy', ['linksnappy.com'], 'Débrideurs & Multi-Hôtes', true, 12, 23500, true],
  ['deepbrid', 'Deepbrid', ['deepbrid.com'], 'Débrideurs & Multi-Hôtes', true, 8, 18500, true],
  ['mega_debrid', 'Mega-Debrid', ['mega-debrid.eu'], 'Débrideurs & Multi-Hôtes', true, 12, 22000, true],

  // --- Galeries & Images ---
  ['imgur', 'Imgur Albums', ['imgur.com', 'i.imgur.com'], 'Galeries & Images', true, 6, 15000, false, true],
  ['flickr', 'Flickr Galleries', ['flickr.com', 'flic.kr'], 'Galeries & Images', true, 6, 14200, false, true],
  ['deviantart', 'DeviantArt', ['deviantart.com', 'fav.me'], 'Galeries & Images', true, 4, 11800, false, true],
  ['artstation', 'ArtStation', ['artstation.com'], 'Galeries & Images', true, 6, 14800, false, true],
  ['pixiv', 'Pixiv', ['pixiv.net'], 'Galeries & Images', true, 4, 11200, false, true],
  ['wikimedia', 'Wikimedia Commons', ['commons.wikimedia.org', 'upload.wikimedia.org'], 'Galeries & Images', true, 8, 18500, false],
  ['behance', 'Behance Projects', ['behance.net'], 'Galeries & Images', true, 6, 13600, false, true],

  // --- Conteneurs & Pastes (Decrypters JDownloader) ---
  ['filecrypt', 'FileCrypt (Conteneur)', ['filecrypt.cc', 'filecrypt.co'], 'Conteneurs & Pastes', true, 1, 0, false, true],
  ['keeplinks', 'KeepLinks (Conteneur)', ['keeplinks.org', 'keeplinks.co'], 'Conteneurs & Pastes', true, 1, 0, false, true],
  ['safelinking', 'SafeLinking / Linkvertise', ['safelinking.net', 'link-to.net'], 'Conteneurs & Pastes', true, 1, 0, false, true],
  ['pastebin', 'Pastebin (Extracteur)', ['pastebin.com'], 'Conteneurs & Pastes', true, 1, 0, false, true],
  ['rentry', 'Rentry.co / PrivateBin', ['rentry.co', 'rentry.org', 'privatebin.net'], 'Conteneurs & Pastes', true, 1, 0, false, true],
  ['pastee', 'Paste.ee / ControlC', ['paste.ee', 'controlc.com', 'justpaste.it'], 'Conteneurs & Pastes', true, 1, 0, false, true],
  ['dlc_container', 'Conteneurs DLC / RSDF / CCF', ['dcrypt.it'], 'Conteneurs & Pastes', true, 1, 0, false, true],
  ['direct_http', 'HTTP / HTTPS / FTP Direct', ['direct.local'], 'Hébergeurs de fichiers', true, 12, 16500, false],
];

export const BUILTIN_HOSTER_PLUGINS: HosterPlugin[] = RAW_HOSTERS.map(
  ([id, name, domains, category, supportsResume, maxChunks, estimatedSpeedKBps, supportsDebrid, isDecrypter]) => ({
    id,
    name,
    domains,
    category,
    supportsResume,
    maxChunks,
    estimatedSpeedKBps,
    supportsDebrid,
    isDecrypter: Boolean(isDecrypter),
    enabled: true,
    isCustom: false,
  })
);

/**
 * Parses a raw user import payload (newline/comma-separated domains, URLs,
 * JDownloader plugin filenames like `RapidgatorNet.java`, or JSON array)
 * into new HosterPlugin entries without duplicating existing domains.
 */
export function parseImportedHosters(
  rawInput: string,
  existingPlugins: HosterPlugin[],
  defaultCategory: HosterCategory = 'Hébergeurs de fichiers'
): { added: HosterPlugin[]; skippedCount: number } {
  const trimmed = rawInput.trim();
  if (!trimmed) return { added: [], skippedCount: 0 };

  const existingDomainSet = new Set<string>();
  for (const plugin of existingPlugins) {
    for (const d of plugin.domains) {
      existingDomainSet.add(d.toLowerCase());
    }
  }

  const added: HosterPlugin[] = [];
  let skippedCount = 0;

  // Try JSON array format first
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        for (const entry of parsed) {
          const domains: string[] = Array.isArray(entry.domains)
            ? entry.domains.map((d: unknown) => normalizeDomainToken(String(d))).filter(Boolean)
            : typeof entry.domain === 'string'
              ? [normalizeDomainToken(entry.domain)].filter(Boolean)
              : [];

          const freshDomains = domains.filter((d) => !existingDomainSet.has(d));
          if (freshDomains.length === 0) {
            skippedCount += 1;
            continue;
          }
          freshDomains.forEach((d) => existingDomainSet.add(d));
          const primary = freshDomains[0];
          const name = typeof entry.name === 'string' && entry.name.trim()
            ? entry.name.trim()
            : domainToDisplayName(primary);

          added.push({
            id: `custom_${primary.replace(/[^a-z0-9]/g, '_')}_${added.length}`,
            name,
            domains: freshDomains,
            category: HOSTER_CATEGORIES.includes(entry.category) ? entry.category : defaultCategory,
            supportsResume: entry.supportsResume !== false,
            maxChunks: typeof entry.maxChunks === 'number' ? Math.max(1, Math.min(16, entry.maxChunks)) : 6,
            estimatedSpeedKBps: typeof entry.estimatedSpeedKBps === 'number' ? entry.estimatedSpeedKBps : 11500,
            supportsDebrid: Boolean(entry.supportsDebrid),
            isDecrypter: Boolean(entry.isDecrypter),
            enabled: true,
            isCustom: true,
          });
        }
        return { added, skippedCount };
      }
    } catch {
      // Fall through to line/token parsing
    }
  }

  // Line / comma / semicolon separated domains or URLs
  const tokens = trimmed
    .split(/[\n,;]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0 && !t.startsWith('#'));

  for (const token of tokens) {
    const domain = normalizeDomainToken(token);
    if (!domain || !domain.includes('.')) {
      skippedCount += 1;
      continue;
    }
    if (existingDomainSet.has(domain)) {
      skippedCount += 1;
      continue;
    }
    existingDomainSet.add(domain);
    added.push({
      id: `custom_${domain.replace(/[^a-z0-9]/g, '_')}_${added.length}`,
      name: domainToDisplayName(domain),
      domains: [domain],
      category: defaultCategory,
      supportsResume: true,
      maxChunks: 6,
      estimatedSpeedKBps: 11500,
      supportsDebrid: false,
      isDecrypter: false,
      enabled: true,
      isCustom: true,
    });
  }

  return { added, skippedCount };
}

function normalizeDomainToken(token: string): string {
  let cleaned = token.trim().toLowerCase();
  if (!cleaned) return '';
  // Handle full URLs
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://') || cleaned.startsWith('ftp://')) {
    try {
      cleaned = new URL(cleaned).hostname.toLowerCase();
    } catch {
      return '';
    }
  }
  // Handle path suffix or trailing slash
  cleaned = cleaned.split('/')[0].split('?')[0].split('#')[0];
  cleaned = cleaned.replace(/^www\./, '');
  // Handle JDownloader Java plugin filenames e.g. RapidgatorNet.java -> rapidgator.net
  if (cleaned.endsWith('.java')) {
    cleaned = cleaned.replace(/\.java$/, '');
    const tldMatch = cleaned.match(/^(.+?)(com|net|org|io|to|cc|me|fr|de|eu|co|sh|gg|nz|tv|sx|ru|uk|es|it|nl|ch)$/);
    if (tldMatch && tldMatch[1].length >= 2) {
      cleaned = `${tldMatch[1]}.${tldMatch[2]}`;
    }
  }
  cleaned = cleaned.replace(/[^a-z0-9.-]/g, '');
  return cleaned;
}

function domainToDisplayName(domain: string): string {
  const base = domain.split('.')[0] || domain;
  return base.charAt(0).toUpperCase() + base.slice(1);
}
