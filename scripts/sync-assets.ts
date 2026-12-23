import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { BLOODDOWNLOADER_LOGO_SVG } from '../src/components/RDownloaderLogo';
import { BUILTIN_HOSTER_PLUGINS } from '../src/core/hosterRegistry';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../src/core/i18n';
import {
  BLOODDOWNLOADER_VERSION,
  base64ToUint8Array,
  buildGitHubActionsPagesYml,
  buildGitHubActionsReleaseYml,
  buildGitHubPagesHtml,
  buildInstallerReadme,
  buildNsisInstallerScript,
  buildWindowsBuildScript,
  buildWindowsCmdLauncher,
  buildWindowsPowerShellInstaller,
} from '../src/core/installerBuilder';
import { BLOODDOWNLOADER_ICO_BASE64 } from '../src/core/installerIconData';
import { DEFAULT_PACKAGIZER_RULES } from '../src/core/seedData';

const ROOT = path.resolve(import.meta.dirname, '..');

function writeFileEnsureDir(relPath: string, content: string | Uint8Array): void {
  const fullPath = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content);
}

function removeIfExists(relPath: string): void {
  const fullPath = path.join(ROOT, relPath);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

async function main(): Promise<void> {
  const icoBytes = base64ToUint8Array(BLOODDOWNLOADER_ICO_BASE64);
  const logoSvg = `${BLOODDOWNLOADER_LOGO_SVG.trim()}\n`;

  // Clean obsolete RDownloader-named generated artifacts
  for (const legacy of [
    'native/assets/rdownloader-logo.svg',
    'installer/rdownloader.nsi',
    'installer/RDownloader-Setup.ps1',
    'installer/RDownloader-Setup.cmd',
    'installer/rdownloader-logo.svg',
    'installer/rdownloader.ico',
    'installer/rdownloader-256.png',
    'installer/RDownloader-Setup-Windows.zip',
    'public/installer/rdownloader.ico',
    'public/installer/RDownloader-Setup-Windows.zip',
    'docs/rdownloader-logo.svg',
    'docs/rdownloader-256.png',
    'docs/RDownloader-Setup-Windows.zip',
    'public/docs/rdownloader-logo.svg',
    'public/docs/rdownloader-256.png',
    'public/docs/RDownloader-Setup-Windows.zip',
  ]) {
    removeIfExists(legacy);
  }

  // 1. Synchronize shared JSON & SVG assets consumed by the native Blood application in native/assets/
  const hostersJson = JSON.stringify(
    BUILTIN_HOSTER_PLUGINS.map((h) => ({
      id: h.id,
      name: h.name,
      domains: h.domains,
      category: h.category,
      supports_resume: h.supportsResume,
      max_chunks: h.maxChunks,
      supports_debrid: h.supportsDebrid,
      is_decrypter: h.isDecrypter,
      enabled: h.enabled,
    })),
    null,
    2
  );
  const rulesJson = JSON.stringify(
    DEFAULT_PACKAGIZER_RULES.map((r) => ({
      id: r.id,
      name: r.name,
      enabled: r.enabled,
      match_domain: r.matchDomain,
      match_extension: r.matchExtension,
      match_filename_pattern: r.matchFilenamePattern,
      only_archives: r.onlyArchives,
      action_subfolder: r.actionSubfolder,
      action_priority: r.actionPriority,
      action_auto_extract: r.actionAutoExtract,
      action_verify_sha256: r.actionVerifySha256,
      action_ignore: r.actionIgnore,
    })),
    null,
    2
  );
  const localesJson = JSON.stringify(
    {
      languages: SUPPORTED_LANGUAGES.map((l) => ({
        code: l.code,
        native_name: l.nativeName,
        dir: l.dir,
      })),
      translations: TRANSLATIONS,
    },
    null,
    2
  );

  writeFileEnsureDir('native/assets/hosters_registry.json', `${hostersJson}\n`);
  writeFileEnsureDir('native/assets/packagizer_rules.json', `${rulesJson}\n`);
  writeFileEnsureDir('native/assets/locales.json', `${localesJson}\n`);
  writeFileEnsureDir('native/assets/blooddownloader-logo.svg', logoSvg);

  writeFileEnsureDir('desktop/assets/hosters_registry.json', `${hostersJson}\n`);
  writeFileEnsureDir('desktop/assets/packagizer_rules.json', `${rulesJson}\n`);
  writeFileEnsureDir('desktop/assets/locales.json', `${localesJson}\n`);

  // 2. Synchronize installer scripts & icons
  const nsi = buildNsisInstallerScript(BLOODDOWNLOADER_VERSION);
  const ps1 = buildWindowsPowerShellInstaller(BLOODDOWNLOADER_VERSION);
  const cmd = buildWindowsCmdLauncher();
  const buildPs1 = buildWindowsBuildScript(BLOODDOWNLOADER_VERSION);
  const readmeTxt = buildInstallerReadme(BLOODDOWNLOADER_VERSION);

  writeFileEnsureDir('installer/blooddownloader.nsi', nsi);
  writeFileEnsureDir('installer/BloodDownloader-Setup.ps1', ps1);
  writeFileEnsureDir('installer/BloodDownloader-Setup.cmd', cmd);
  writeFileEnsureDir('installer/build-installer.ps1', buildPs1);
  writeFileEnsureDir('installer/README.txt', readmeTxt);
  writeFileEnsureDir('installer/blooddownloader-logo.svg', logoSvg);
  writeFileEnsureDir('installer/blooddownloader.ico', icoBytes);
  writeFileEnsureDir('public/installer/blooddownloader.ico', icoBytes);

  // 3. Build deterministic DEFLATE-compressed Windows setup bundle ZIP
  const zip = new JSZip();
  const folder = zip.folder('BloodDownloader-Setup-Windows');
  if (!folder) throw new Error('Failed to create ZIP folder');
  const fixedDate = new Date('2026-12-23T08:30:00Z');
  folder.file('blooddownloader.ico', icoBytes, { date: fixedDate });
  folder.file('blooddownloader-logo.svg', logoSvg, { date: fixedDate });
  folder.file('BloodDownloader-Setup.cmd', cmd, { date: fixedDate });
  folder.file('BloodDownloader-Setup.ps1', ps1, { date: fixedDate });
  folder.file('blooddownloader.nsi', nsi, { date: fixedDate });
  folder.file('build-installer.ps1', buildPs1, { date: fixedDate });
  folder.file('README.txt', readmeTxt, { date: fixedDate });

  const zipBytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  for (const target of [
    'installer/BloodDownloader-Setup-Windows.zip',
    'docs/BloodDownloader-Setup-Windows.zip',
    'public/docs/BloodDownloader-Setup-Windows.zip',
    'public/installer/BloodDownloader-Setup-Windows.zip',
  ]) {
    writeFileEnsureDir(target, zipBytes);
  }

  // 4. Synchronize GitHub Pages docs/ and public/docs/
  const pagesHtml = buildGitHubPagesHtml(BLOODDOWNLOADER_VERSION);
  writeFileEnsureDir('docs/.nojekyll', '');
  writeFileEnsureDir('docs/index.html', pagesHtml);
  writeFileEnsureDir('docs/blooddownloader-logo.svg', logoSvg);
  writeFileEnsureDir('docs/favicon.ico', icoBytes);

  writeFileEnsureDir('public/docs/index.html', pagesHtml);
  writeFileEnsureDir('public/docs/blooddownloader-logo.svg', logoSvg);
  writeFileEnsureDir('public/docs/favicon.ico', icoBytes);

  for (const imgName of [
    'app-preview.png',
    'app-preview.webp',
    'blooddownloader-icon.png',
    'blooddownloader-icon.webp',
    'hero-splash.webp',
    'hero-splash.jpg',
    'cta-ribbon.webp',
    'cta-ribbon.jpg',
  ]) {
    const srcImg = path.join(ROOT, 'docs', imgName);
    if (fs.existsSync(srcImg)) {
      writeFileEnsureDir(path.join('public/docs', imgName), fs.readFileSync(srcImg));
    }
  }

  // 5. Synchronize GitHub Actions workflows
  writeFileEnsureDir('.github/workflows/deploy-pages.yml', buildGitHubActionsPagesYml());
  writeFileEnsureDir('.github/workflows/release-installer.yml', buildGitHubActionsReleaseYml());

  console.log('Synchronized BloodDownloader native/assets/, installer/, docs/, public/docs/, and .github/workflows/ cleanly.');
}

void main();
