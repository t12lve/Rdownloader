import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { RDOWNLOADER_LOGO_SVG } from '../src/components/RDownloaderLogo';
import { BUILTIN_HOSTER_PLUGINS } from '../src/core/hosterRegistry';
import {
  RDOWNLOADER_VERSION,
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
import { RDOWNLOADER_ICO_BASE64 } from '../src/core/installerIconData';
import { DEFAULT_PACKAGIZER_RULES } from '../src/core/seedData';
import { buildRustProjectFiles } from '../src/rustExport/rustProjectFiles';

const ROOT = path.resolve(import.meta.dirname, '..');

function writeFileEnsureDir(relPath: string, content: string | Uint8Array): void {
  const fullPath = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content);
}

async function main(): Promise<void> {
  const icoBytes = base64ToUint8Array(RDOWNLOADER_ICO_BASE64);
  const logoSvg = `${RDOWNLOADER_LOGO_SVG.trim()}\n`;

  // 1. Materialize native Rust crate in native/
  const rustFiles = buildRustProjectFiles(BUILTIN_HOSTER_PLUGINS, DEFAULT_PACKAGIZER_RULES);
  for (const file of rustFiles) {
    if (
      file.path === 'Cargo.toml' ||
      file.path === 'build.rs' ||
      file.path.startsWith('src/') ||
      file.path.startsWith('assets/')
    ) {
      let content = file.content;
      if (file.path === 'Cargo.toml') {
        // [profile.release] lives in the workspace root Cargo.toml
        content = content.replace(/\n\[profile\.release\][\s\S]*$/, '\n');
      }
      writeFileEnsureDir(path.join('native', file.path), content);
    }
  }

  // 2. Synchronize installer scripts & icons
  const nsi = buildNsisInstallerScript(RDOWNLOADER_VERSION);
  const ps1 = buildWindowsPowerShellInstaller(RDOWNLOADER_VERSION);
  const cmd = buildWindowsCmdLauncher();
  const buildPs1 = buildWindowsBuildScript(RDOWNLOADER_VERSION);
  const readmeTxt = buildInstallerReadme(RDOWNLOADER_VERSION);

  writeFileEnsureDir('installer/rdownloader.nsi', nsi);
  writeFileEnsureDir('installer/RDownloader-Setup.ps1', ps1);
  writeFileEnsureDir('installer/RDownloader-Setup.cmd', cmd);
  writeFileEnsureDir('installer/build-installer.ps1', buildPs1);
  writeFileEnsureDir('installer/README.txt', readmeTxt);
  writeFileEnsureDir('installer/rdownloader-logo.svg', logoSvg);
  writeFileEnsureDir('installer/rdownloader.ico', icoBytes);
  writeFileEnsureDir('public/installer/rdownloader.ico', icoBytes);

  // 3. Build deterministic DEFLATE-compressed Windows setup bundle ZIP
  const zip = new JSZip();
  const folder = zip.folder('RDownloader-Setup-Windows');
  if (!folder) throw new Error('Failed to create ZIP folder');
  const fixedDate = new Date('2026-12-23T06:00:00Z');
  folder.file('rdownloader.ico', icoBytes, { date: fixedDate });
  folder.file('rdownloader-logo.svg', logoSvg, { date: fixedDate });
  folder.file('RDownloader-Setup.cmd', cmd, { date: fixedDate });
  folder.file('RDownloader-Setup.ps1', ps1, { date: fixedDate });
  folder.file('rdownloader.nsi', nsi, { date: fixedDate });
  folder.file('build-installer.ps1', buildPs1, { date: fixedDate });
  folder.file('README.txt', readmeTxt, { date: fixedDate });

  const zipBytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  for (const target of [
    'installer/RDownloader-Setup-Windows.zip',
    'docs/RDownloader-Setup-Windows.zip',
    'public/docs/RDownloader-Setup-Windows.zip',
    'public/installer/RDownloader-Setup-Windows.zip',
  ]) {
    writeFileEnsureDir(target, zipBytes);
  }

  // 4. Synchronize GitHub Pages docs/ and public/docs/
  const pagesHtml = buildGitHubPagesHtml(RDOWNLOADER_VERSION);
  writeFileEnsureDir('docs/.nojekyll', '');
  writeFileEnsureDir('docs/index.html', pagesHtml);
  writeFileEnsureDir('docs/rdownloader-logo.svg', logoSvg);
  writeFileEnsureDir('docs/favicon.ico', icoBytes);

  writeFileEnsureDir('public/docs/index.html', pagesHtml);
  writeFileEnsureDir('public/docs/rdownloader-logo.svg', logoSvg);
  writeFileEnsureDir('public/docs/favicon.ico', icoBytes);

  for (const imgName of ['app-preview.png', 'app-preview.webp']) {
    const srcImg = path.join(ROOT, 'docs', imgName);
    if (fs.existsSync(srcImg)) {
      writeFileEnsureDir(path.join('public/docs', imgName), fs.readFileSync(srcImg));
    }
  }

  // 5. Synchronize GitHub Actions workflows
  writeFileEnsureDir('.github/workflows/deploy-pages.yml', buildGitHubActionsPagesYml());
  writeFileEnsureDir('.github/workflows/release-installer.yml', buildGitHubActionsReleaseYml());

  console.log('Synchronized native/, installer/, docs/, public/docs/, and .github/workflows/ cleanly.');
}

void main();
