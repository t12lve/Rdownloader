import JSZip from 'jszip';
import { BLOODDOWNLOADER_LOGO_SVG } from '../components/RDownloaderLogo';
import { BLOODDOWNLOADER_ICO_BASE64 } from './installerIconData';

export const BLOODDOWNLOADER_VERSION = '2.2.0';
/** Backward-compatible alias */
export const RDOWNLOADER_VERSION = BLOODDOWNLOADER_VERSION;

export function base64ToUint8Array(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Fast & ultra-lightweight NSIS solid-LZMA Windows Installer script.
 * Installs BloodDownloader.exe (GUI) + blooddownloader-cli.exe (CLI & MCP) into
 * C:\Program Files\BloodDownloader, embeds blooddownloader.ico, registers classic
 * Windows Uninstaller + file associations (.dlc, .crawljob, .meta4).
 */
export function buildNsisInstallerScript(version = BLOODDOWNLOADER_VERSION): string {
  return `; BloodDownloader — Native Windows Installer (NSIS 3+)
; Target: C:\\Program Files\\BloodDownloader + Classic Windows Uninstaller + Embedded Ruby Icon (.ico)
Unicode True
!include "MUI2.nsh"
!include "x64.nsh"

!ifndef APP_VERSION
  !define APP_VERSION "${version}"
!endif
!ifndef WIN_STAGE_DIR
  !define WIN_STAGE_DIR "../dist-installer/.stage/win"
!endif
!ifndef OUT_FILE
  !define OUT_FILE "../dist-installer/BloodDownloader-Setup-x64.exe"
!endif

!define APP_NAME "BloodDownloader"
!define APP_PUBLISHER "BloodDownloader Contributors"
!define APP_EXE "BloodDownloader.exe"
!define APP_CLI "blooddownloader-cli.exe"
!define APP_ICON "blooddownloader.ico"
!define UNINSTALL_KEY "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\BloodDownloader"

Name "\${APP_NAME} \${APP_VERSION}"
OutFile "\${OUT_FILE}"
InstallDir "$PROGRAMFILES64\\\${APP_NAME}"
InstallDirRegKey HKLM "\${UNINSTALL_KEY}" "InstallLocation"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 32
ShowInstDetails show
ShowUninstDetails show

; Embed BloodDownloader Ruby Crest in Installer, Uninstaller & Window Header
!define MUI_ICON "\${APP_ICON}"
!define MUI_UNICON "\${APP_ICON}"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\\\${APP_EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Lancer BloodDownloader maintenant"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "English"

Section "BloodDownloader (Natif Windows x64)" SecMain
  SectionIn RO
  SetOutPath "$INSTDIR"

  ; Core native GUI + CLI/MCP binaries + multi-resolution ruby crest icon
  File "\${WIN_STAGE_DIR}/\${APP_EXE}"
  File "\${WIN_STAGE_DIR}/\${APP_CLI}"
  File "\${APP_ICON}"
  File "blooddownloader-logo.svg"

  ; Generate classic Windows Uninstaller in Program Files
  WriteUninstaller "$INSTDIR\\Uninstall.exe"

  ; Start Menu & Desktop shortcuts with BloodDownloader Logo
  CreateDirectory "$SMPROGRAMS\\\${APP_NAME}"
  CreateShortCut "$SMPROGRAMS\\\${APP_NAME}\\\${APP_NAME}.lnk" "$INSTDIR\\\${APP_EXE}" "" "$INSTDIR\\\${APP_ICON}" 0
  CreateShortCut "$SMPROGRAMS\\\${APP_NAME}\\Désinstaller \${APP_NAME}.lnk" "$INSTDIR\\Uninstall.exe" "" "$INSTDIR\\\${APP_ICON}" 0
  CreateShortCut "$DESKTOP\\\${APP_NAME}.lnk" "$INSTDIR\\\${APP_EXE}" "" "$INSTDIR\\\${APP_ICON}" 0

  ; Classic Windows Add/Remove Programs (Apps & Features) registration
  WriteRegStr HKLM "\${UNINSTALL_KEY}" "DisplayName" "\${APP_NAME}"
  WriteRegStr HKLM "\${UNINSTALL_KEY}" "DisplayVersion" "\${APP_VERSION}"
  WriteRegStr HKLM "\${UNINSTALL_KEY}" "Publisher" "\${APP_PUBLISHER}"
  WriteRegStr HKLM "\${UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "\${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\\\${APP_ICON}"
  WriteRegStr HKLM "\${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\\Uninstall.exe"'
  WriteRegStr HKLM "\${UNINSTALL_KEY}" "QuietUninstallString" '"$INSTDIR\\Uninstall.exe" /S'
  WriteRegDWORD HKLM "\${UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD HKLM "\${UNINSTALL_KEY}" "NoRepair" 1
  WriteRegDWORD HKLM "\${UNINSTALL_KEY}" "EstimatedSize" 16500

  ; JDownloader-compatible file associations (.dlc, .ccf, .rsdf, .crawljob, .meta4, .metalink)
  WriteRegStr HKCR "BloodDownloader.Container" "" "Conteneur de liens BloodDownloader"
  WriteRegStr HKCR "BloodDownloader.Container\\DefaultIcon" "" "$INSTDIR\\\${APP_ICON},0"
  WriteRegStr HKCR "BloodDownloader.Container\\shell\\open\\command" "" '"$INSTDIR\\\${APP_CLI}" --open-container "%1"'
  WriteRegStr HKCR ".dlc" "" "BloodDownloader.Container"
  WriteRegStr HKCR ".ccf" "" "BloodDownloader.Container"
  WriteRegStr HKCR ".rsdf" "" "BloodDownloader.Container"
  WriteRegStr HKCR ".crawljob" "" "BloodDownloader.Container"
  WriteRegStr HKCR ".meta4" "" "BloodDownloader.Container"
  WriteRegStr HKCR ".metalink" "" "BloodDownloader.Container"

  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
SectionEnd

Section "Uninstall"
  ; Remove shortcuts
  Delete "$DESKTOP\\\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\\\${APP_NAME}\\\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\\\${APP_NAME}\\Désinstaller \${APP_NAME}.lnk"
  RMDir "$SMPROGRAMS\\\${APP_NAME}"

  ; Remove installed files & directory from Program Files
  Delete "$INSTDIR\\\${APP_EXE}"
  Delete "$INSTDIR\\\${APP_CLI}"
  Delete "$INSTDIR\\\${APP_ICON}"
  Delete "$INSTDIR\\blooddownloader-logo.svg"
  Delete "$INSTDIR\\Uninstall.exe"
  RMDir "$INSTDIR"

  ; Clean Windows Add/Remove Programs & File Associations
  DeleteRegKey HKLM "\${UNINSTALL_KEY}"
  DeleteRegKey HKCR "BloodDownloader.Container"
  DeleteRegKey HKCR ".dlc"
  DeleteRegKey HKCR ".ccf"
  DeleteRegKey HKCR ".rsdf"
  DeleteRegKey HKCR ".crawljob"
  DeleteRegKey HKCR ".meta4"
  DeleteRegKey HKCR ".metalink"

  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
SectionEnd
`;
}

/**
 * Zero-dependency Windows PowerShell fast installer & classic uninstaller.
 * Installs directly into C:\Program Files\BloodDownloader with blooddownloader.ico,
 * Start Menu + Desktop shortcuts, and Apps & Features uninstall entry.
 */
export function buildWindowsPowerShellInstaller(version = BLOODDOWNLOADER_VERSION): string {
  return `# BloodDownloader ${version} — Installeur Rapide & Léger Windows (Program Files + Uninstaller classique)
param(
  [switch]$Uninstall,
  [switch]$Silent
)

$ErrorActionPreference = "Stop"
$AppName = "BloodDownloader"
$AppVersion = "${version}"
$Publisher = "BloodDownloader Contributors"
$InstallDir = Join-Path $env:ProgramFiles $AppName
$UninstRegPath = "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\$AppName"
$StartMenuDir = Join-Path $env:ProgramData "Microsoft\\Windows\\Start Menu\\Programs\\$AppName"
$DesktopShortcut = Join-Path ([Environment]::GetFolderPath("CommonDesktopDirectory")) "$AppName.lnk"

function Ensure-Admin {
  $current = [Security.Principal.WindowsIdentity]::GetCurrent()
  $principal = New-Object Security.Principal.WindowsPrincipal($current)
  if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    $argsList = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "\`"$PSCommandPath\`"")
    if ($Uninstall) { $argsList += "-Uninstall" }
    if ($Silent) { $argsList += "-Silent" }
    Start-Process powershell.exe -Verb RunAs -ArgumentList $argsList
    exit 0
  }
}

function Invoke-Uninstall {
  Ensure-Admin
  Write-Host "Désinstallation de $AppName..." -ForegroundColor Cyan
  if (Test-Path $DesktopShortcut) { Remove-Item $DesktopShortcut -Force -ErrorAction SilentlyContinue }
  if (Test-Path $StartMenuDir) { Remove-Item $StartMenuDir -Recurse -Force -ErrorAction SilentlyContinue }
  if (Test-Path $UninstRegPath) { Remove-Item $UninstRegPath -Recurse -Force -ErrorAction SilentlyContinue }
  foreach ($ext in @(".dlc", ".ccf", ".rsdf", ".crawljob", ".meta4", ".metalink")) {
    Remove-Item "Registry::HKEY_CLASSES_ROOT\\$ext" -Recurse -Force -ErrorAction SilentlyContinue
  }
  Remove-Item "Registry::HKEY_CLASSES_ROOT\\BloodDownloader.Container" -Recurse -Force -ErrorAction SilentlyContinue
  if (Test-Path $InstallDir) {
    Start-Process cmd.exe -ArgumentList "/c timeout /t 1 /nobreak >nul & rmdir /s /q \`"$InstallDir\`"" -WindowStyle Hidden
  }
  Write-Host "$AppName a été désinstallé proprement." -ForegroundColor Green
}

if ($Uninstall) {
  Invoke-Uninstall
  exit 0
}

Ensure-Admin
Write-Host "Installation de $AppName $AppVersion dans $InstallDir..." -ForegroundColor Cyan

New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
$SourceDir = Split-Path -Parent $PSCommandPath

# Copy multi-resolution icon & SVG emblem
Copy-Item (Join-Path $SourceDir "blooddownloader.ico") (Join-Path $InstallDir "blooddownloader.ico") -Force
if (Test-Path (Join-Path $SourceDir "blooddownloader-logo.svg")) {
  Copy-Item (Join-Path $SourceDir "blooddownloader-logo.svg") (Join-Path $InstallDir "blooddownloader-logo.svg") -Force
}

# Copy native binary if built locally, otherwise install lightweight launcher
$BinTarget = Join-Path $InstallDir "blooddownloader.exe"
$LocalBin = Join-Path $SourceDir "blooddownloader.exe"
if (Test-Path $LocalBin) {
  Copy-Item $LocalBin $BinTarget -Force
  $LaunchTarget = $BinTarget
} else {
  $LauncherCmd = Join-Path $InstallDir "BloodDownloader.cmd"
  Set-Content -Path $LauncherCmd -Encoding ASCII -Value "@echo off\`r\`nstart \`"\`" \`"https://t12lve.github.io/Rdownloader/app/\`"\`r\`n"
  $LaunchTarget = $LauncherCmd
}

# Install classic uninstaller inside Program Files\\BloodDownloader
$UninstallPs1 = Join-Path $InstallDir "Uninstall.ps1"
$UninstallCmd = Join-Path $InstallDir "Uninstall.cmd"
Copy-Item $PSCommandPath $UninstallPs1 -Force
Set-Content -Path $UninstallCmd -Encoding ASCII -Value "@echo off\`r\`npowershell.exe -NoProfile -ExecutionPolicy Bypass -File \`"%~dp0Uninstall.ps1\`" -Uninstall\`r\`n"

# Create Start Menu & Desktop shortcuts with BloodDownloader Logo (.ico)
New-Item -ItemType Directory -Path $StartMenuDir -Force | Out-Null
$WshShell = New-Object -ComObject WScript.Shell
$IconPath = Join-Path $InstallDir "blooddownloader.ico"

$ScApp = $WshShell.CreateShortcut((Join-Path $StartMenuDir "$AppName.lnk"))
$ScApp.TargetPath = $LaunchTarget
$ScApp.WorkingDirectory = $InstallDir
$ScApp.IconLocation = "$IconPath,0"
$ScApp.Description = "BloodDownloader — Gestionnaire de téléchargements natif en Blood"
$ScApp.Save()

$ScUninst = $WshShell.CreateShortcut((Join-Path $StartMenuDir "Désinstaller $AppName.lnk"))
$ScUninst.TargetPath = $UninstallCmd
$ScUninst.WorkingDirectory = $InstallDir
$ScUninst.IconLocation = "$IconPath,0"
$ScUninst.Save()

$ScDesk = $WshShell.CreateShortcut($DesktopShortcut)
$ScDesk.TargetPath = $LaunchTarget
$ScDesk.WorkingDirectory = $InstallDir
$ScDesk.IconLocation = "$IconPath,0"
$ScDesk.Save()

# Register classic Windows Add/Remove Programs entry (Control Panel & Settings > Apps)
New-Item -Path $UninstRegPath -Force | Out-Null
Set-ItemProperty -Path $UninstRegPath -Name "DisplayName" -Value $AppName
Set-ItemProperty -Path $UninstRegPath -Name "DisplayVersion" -Value $AppVersion
Set-ItemProperty -Path $UninstRegPath -Name "Publisher" -Value $Publisher
Set-ItemProperty -Path $UninstRegPath -Name "InstallLocation" -Value $InstallDir
Set-ItemProperty -Path $UninstRegPath -Name "DisplayIcon" -Value $IconPath
Set-ItemProperty -Path $UninstRegPath -Name "UninstallString" -Value "\`"$UninstallCmd\`""
Set-ItemProperty -Path $UninstRegPath -Name "QuietUninstallString" -Value "powershell.exe -NoProfile -ExecutionPolicy Bypass -File \`"$UninstallPs1\`" -Uninstall -Silent"
Set-ItemProperty -Path $UninstRegPath -Name "NoModify" -Value 1 -Type DWord
Set-ItemProperty -Path $UninstRegPath -Name "NoRepair" -Value 1 -Type DWord
Set-ItemProperty -Path $UninstRegPath -Name "EstimatedSize" -Value 4800 -Type DWord

# File associations (.dlc, .ccf, .rsdf, .crawljob, .meta4, .metalink)
New-Item -Path "Registry::HKEY_CLASSES_ROOT\\BloodDownloader.Container\\DefaultIcon" -Force | Out-Null
Set-ItemProperty -Path "Registry::HKEY_CLASSES_ROOT\\BloodDownloader.Container" -Name "(Default)" -Value "Conteneur BloodDownloader"
Set-ItemProperty -Path "Registry::HKEY_CLASSES_ROOT\\BloodDownloader.Container\\DefaultIcon" -Name "(Default)" -Value "$IconPath,0"
New-Item -Path "Registry::HKEY_CLASSES_ROOT\\BloodDownloader.Container\\shell\\open\\command" -Force | Out-Null
Set-ItemProperty -Path "Registry::HKEY_CLASSES_ROOT\\BloodDownloader.Container\\shell\\open\\command" -Name "(Default)" -Value "\`"$LaunchTarget\`" --open-container \`"%1\`""
foreach ($ext in @(".dlc", ".ccf", ".rsdf", ".crawljob", ".meta4", ".metalink")) {
  New-Item -Path "Registry::HKEY_CLASSES_ROOT\\$ext" -Force | Out-Null
  Set-ItemProperty -Path "Registry::HKEY_CLASSES_ROOT\\$ext" -Name "(Default)" -Value "BloodDownloader.Container"
}

Write-Host "BloodDownloader $AppVersion installé dans $InstallDir (désinstalleur enregistré dans Windows)." -ForegroundColor Green
if (-not $Silent) {
  Read-Host "Appuyez sur Entrée pour terminer"
}
`;
}

export function buildWindowsCmdLauncher(): string {
  return `@echo off
title BloodDownloader — Installation rapide (Program Files)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0BloodDownloader-Setup.ps1" %*
`;
}

export function buildWindowsBuildScript(version = BLOODDOWNLOADER_VERSION): string {
  return `# Compile BloodDownloader en binaire natif Blood + installeur NSIS léger
$ErrorActionPreference = "Stop"

Write-Host "[1/3] Compilation Blood native..." -ForegroundColor Cyan
Push-Location native
blood build -o blooddownloader.exe
Pop-Location

New-Item -ItemType Directory -Path "dist-installer" -Force | Out-Null

if (Get-Command makensis -ErrorAction SilentlyContinue) {
  Write-Host "[2/3] Empaquetage NSIS LZMA solide avec blooddownloader.ico..." -ForegroundColor Cyan
  makensis installer\\blooddownloader.nsi
  Write-Host "[3/3] Installeur prêt : dist-installer\\BloodDownloader-Setup-x64.exe (v${version})" -ForegroundColor Green
} else {
  Write-Host "NSIS non détecté : génération de l'installeur natif PowerShell dans dist-installer\\BloodDownloader-Setup-Windows..." -ForegroundColor Yellow
  $Out = "dist-installer\\BloodDownloader-Setup-Windows"
  New-Item -ItemType Directory -Path $Out -Force | Out-Null
  Copy-Item "native\\blooddownloader.exe" $Out -Force
  Copy-Item "installer\\blooddownloader.ico" $Out -Force
  Copy-Item "installer\\blooddownloader-logo.svg" $Out -Force
  Copy-Item "installer\\BloodDownloader-Setup.cmd" $Out -Force
  Copy-Item "installer\\BloodDownloader-Setup.ps1" $Out -Force
  Compress-Archive -Path "$Out\\*" -DestinationPath "dist-installer\\BloodDownloader-Setup-x64-v${version}.zip" -Force
  Write-Host "[3/3] Archive prête : dist-installer\\BloodDownloader-Setup-x64-v${version}.zip" -ForegroundColor Green
}
`;
}

export function buildRustWinresBuildRs(): string {
  return `// Embeds installer/blooddownloader.ico directly into blooddownloader.exe on Windows
fn main() {
    #[cfg(windows)]
    {
        let icon_path = if std::path::Path::new("installer/blooddownloader.ico").exists() {
            "installer/blooddownloader.ico"
        } else {
            "../installer/blooddownloader.ico"
        };
        let mut res = winres::WindowsResource::new();
        res.set_icon(icon_path);
        res.set("ProductName", "BloodDownloader");
        res.set("FileDescription", "BloodDownloader — Gestionnaire de téléchargements natif en Blood");
        res.set("LegalCopyright", "MIT OR Apache-2.0");
        let _ = res.compile();
    }
}
`;
}

export function buildGitHubActionsReleaseYml(): string {
  return `name: Build Multi-OS Native Installers & Releases

on:
  push:
    tags:
      - 'v*'
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build-all-os-installers:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7

      - uses: actions/setup-node@v7
        with:
          node-version: 22

      - uses: actions/setup-go@v6
        with:
          go-version: '1.24'

      - name: Install Clang, LLD, NSIS, mingw windres, and xorriso
        run: |
          sudo apt-get update -qq
          sudo apt-get install -yqq clang lld nsis binutils-mingw-w64-x86-64 xorriso

      - name: Install Blood v0.0.19 toolchain (SHA-256 verified)
        run: |
          curl -fsSLO https://raw.githubusercontent.com/anomalyco/blood/HEAD/tools/install/install.sh
          sh install.sh --version 0.0.19
          rm -f install.sh
          echo "$HOME/.blood/bin" >> "$GITHUB_PATH"

      - name: Install Node dependencies & verify TypeScript + Blood + Go tests
        run: |
          npm install --no-audit --no-fund
          npm run lint
          npm test
          (cd native && blood pkg fetch && blood check && blood lint analytics.blood benchmark.blood blooddownloader_tests.blood containers.blood downloader.blood hosters.blood i18n.blood main.blood mcp.blood packagizer.blood smart_parser.blood util.blood && blood test)
          (cd desktop && go test -v ./...)

      - name: Compile native binaries and build Windows (.exe), Linux (.deb/.tar.gz), and macOS (.dmg) installers
        run: |
          REL_VERSION="\${GITHUB_REF_NAME#v}"
          if [ -z "$REL_VERSION" ] || [ "$REL_VERSION" = "main" ]; then
            REL_VERSION="${BLOODDOWNLOADER_VERSION}"
          fi
          bash scripts/build-installers.sh "$REL_VERSION"

      - name: Upload multi-OS installer artifacts
        uses: actions/upload-artifact@v7
        with:
          name: blooddownloader-installers
          path: |
            dist-installer/BloodDownloader-Setup-x64.exe
            dist-installer/BloodDownloader-windows-x64-portable.zip
            dist-installer/BloodDownloader-linux-x64.deb
            dist-installer/BloodDownloader-linux-x64.tar.gz
            dist-installer/BloodDownloader-macos-arm64.dmg
            dist-installer/BloodDownloader-macos-x64.dmg
            dist-installer/SHA256SUMS.txt

  publish-release:
    needs: [build-all-os-installers]
    if: always() && startsWith(github.ref, 'refs/tags/v') && needs.build-all-os-installers.result == 'success'
    runs-on: ubuntu-latest
    steps:
      - name: Download all built installer artifacts
        uses: actions/download-artifact@v8
        with:
          path: release-assets
          merge-multiple: true

      - name: Publish or update GitHub Release with all OS installers
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          TAG: \${{ github.ref_name }}
          REPO: \${{ github.repository }}
        run: |
          if [ -z "$(ls -A release-assets 2>/dev/null)" ]; then
            echo "No release assets produced." >&2
            exit 1
          fi
          if ! gh release view "$TAG" -R "$REPO" >/dev/null 2>&1; then
            gh release create "$TAG" -R "$REPO" --title "BloodDownloader $TAG" --generate-notes
          fi
          gh release upload "$TAG" -R "$REPO" release-assets/* --clobber
`;
}

export function buildGitHubActionsPagesYml(): string {
  return `name: Deploy Landing Page & Web App to GitHub Pages

on:
  push:
    branches: ['main']
    paths:
      - 'docs/**'
      - 'src/**'
      - 'public/**'
      - 'index.html'
      - 'package.json'
      - 'vite.config.ts'
      - '.github/workflows/deploy-pages.yml'
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  deploy:
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7

      - uses: actions/setup-node@v7
        with:
          node-version: 22

      - name: Install dependencies
        run: npm install --no-audit --no-fund

      - name: Run typecheck & unit tests
        run: |
          npm run lint
          npm test

      - name: Assemble GitHub Pages bundle (landing page + /app web demo)
        run: |
          rm -rf pages-site
          mkdir -p pages-site
          cp -a docs/. pages-site/
          npx vite build --base=./ --outDir=pages-site/app

      - uses: actions/configure-pages@v6
        with:
          enablement: true

      - uses: actions/upload-pages-artifact@v5
        with:
          path: 'pages-site'

      - id: deployment
        uses: actions/deploy-pages@v5
`;
}

export function buildInstallerReadme(version = BLOODDOWNLOADER_VERSION): string {
  return `BloodDownloader ${version} — Kit d'installation Windows rapide & léger
======================================================================

Contenu :
- BloodDownloader-Setup.cmd  : Lanceur double-clic (élévation UAC automatique)
- BloodDownloader-Setup.ps1  : Installe dans C:\\Program Files\\BloodDownloader, crée
                               les raccourcis Menu Démarrer & Bureau avec l'icône
                               blooddownloader.ico, associe .dlc/.crawljob/.meta4 et
                               enregistre le désinstalleur classique dans Windows
                               (Paramètres > Applications / Panneau de configuration).
- blooddownloader.ico        : Icône multi-résolution (16 à 256 px) BloodDownloader.
- blooddownloader.nsi        : Script NSIS LZMA solide pour générer un .exe unique
                               avec makensis.
- build-installer.ps1        : Script PowerShell de compilation Blood + NSIS.

Désinstallation classique :
  Paramètres Windows > Applications > BloodDownloader > Désinstaller
  ou directement : C:\\Program Files\\BloodDownloader\\Uninstall.cmd
`;
}

/**
 * Generates the standalone, zero-dependency GitHub Pages landing page HTML
 * presenting BloodDownloader in a refined nocturnal Dracula / Venetian crimson
 * liquid-lacquer aesthetic — classy, editorial, zero gore, concrete product focus.
 */
export function buildGitHubPagesHtml(version = BLOODDOWNLOADER_VERSION): string {
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="dark" />
    <title>BloodDownloader — Gestionnaire de téléchargements natif en Blood</title>
    <meta
      name="description"
      content="Téléchargez à pleine vitesse sans Java ni publicité. BloodDownloader est un gestionnaire de téléchargements natif écrit en Blood (2,3 Mo) : collecteur intelligent, 149 hébergeurs, fusion de miroirs, conteneurs JDownloader et serveur MCP."
    />
    <meta property="og:title" content="BloodDownloader — Gestionnaire de téléchargements natif en Blood" />
    <meta
      property="og:description"
      content="L'alternative rapide, libre et sans JVM à JDownloader, compilée nativement en Blood."
    />
    <meta property="og:url" content="https://t12lve.github.io/Rdownloader/" />
    <meta property="og:image" content="https://t12lve.github.io/Rdownloader/app-preview.png" />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="BloodDownloader — Gestionnaire de téléchargements natif en Blood" />
    <meta
      name="twitter:description"
      content="Téléchargements multi-segments HTTP Range, 149 hébergeurs, fusion de miroirs, conteneurs JDownloader et serveur MCP."
    />
    <meta name="twitter:image" content="https://t12lve.github.io/Rdownloader/app-preview.png" />
    <link rel="icon" type="image/x-icon" href="./favicon.ico" />
    <link rel="icon" type="image/png" sizes="256x256" href="./blooddownloader-icon.png" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600&family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400&family=JetBrains+Mono:wght@400;500;600&display=swap"
      rel="stylesheet"
    />
    <style>
      :root {
        --bg: #0a090e;
        --bg-deep: #07060a;
        --surface: #111018;
        --surface-elevated: #171622;
        --surface-subtle: #1c1b29;
        --border: rgba(244, 241, 238, 0.09);
        --border-strong: rgba(244, 241, 238, 0.18);
        --border-crimson: rgba(196, 25, 48, 0.36);

        --ink: #f4f1ee;
        --ink-muted: #a7a6b8;
        --ink-subtle: #8b899e;

        --crimson: #c41930;
        --crimson-bright: #e5485b;
        --crimson-btn: #a81428;
        --crimson-btn-hover: #c41930;
        --crimson-tint: rgba(184, 22, 44, 0.14);

        --champagne: #d4af7a;
        --champagne-soft: rgba(212, 175, 122, 0.24);
        --emerald: #34d399;
        --emerald-tint: rgba(52, 211, 153, 0.12);

        --font-serif: 'Cormorant Garamond', Georgia, 'Times New Roman', serif;
        --font-sans: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
        --font-mono: 'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace;

        --radius-sm: 6px;
        --radius-md: 10px;
        --radius-lg: 14px;
        --shadow-frame: 0 32px 80px -24px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(244, 241, 238, 0.08);

        color-scheme: dark;
        accent-color: #c41930;
        scrollbar-color: rgba(167, 166, 184, 0.3) #0a090e;
      }

      *,
      *::before,
      *::after {
        box-sizing: border-box;
      }

      html {
        scroll-behavior: smooth;
        background: var(--bg);
        color: var(--ink);
      }

      body {
        margin: 0;
        font-family: var(--font-sans);
        font-size: 16px;
        line-height: 1.62;
        color: var(--ink);
        background: var(--bg);
        -webkit-font-smoothing: antialiased;
        overflow-x: clip;
      }

      img {
        max-width: 100%;
        height: auto;
      }

      a {
        color: inherit;
      }

      :focus-visible {
        outline: 2px solid var(--crimson-bright);
        outline-offset: 2px;
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
      }

      .skip-link {
        position: absolute;
        left: 16px;
        top: -64px;
        background: var(--crimson-btn);
        color: #ffffff;
        padding: 10px 16px;
        border-radius: var(--radius-sm);
        font-size: 14px;
        font-weight: 600;
        text-decoration: none;
        z-index: 100;
      }

      .skip-link:focus {
        top: 12px;
      }

      .container {
        width: min(1120px, 100% - 40px);
        margin-inline: auto;
      }

      /* ─── HEADER & NAVIGATION ─── */
      .site-header {
        position: sticky;
        top: 0;
        z-index: 40;
        background: rgba(10, 9, 14, 0.86);
        backdrop-filter: blur(12px);
        border-bottom: 1px solid var(--border);
      }

      .header-inner {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
        min-height: 66px;
      }

      .brand-link {
        display: inline-flex;
        align-items: center;
        gap: 11px;
        text-decoration: none;
        font-family: var(--font-serif);
        font-size: 22px;
        font-weight: 700;
        letter-spacing: 0.01em;
        color: var(--ink);
        white-space: nowrap;
      }

      .brand-link img {
        width: 30px;
        height: 30px;
        display: block;
        border-radius: 7px;
      }

      .brand-accent {
        color: var(--crimson-bright);
      }

      .nav-links {
        display: flex;
        align-items: center;
        gap: 26px;
      }

      .nav-links a {
        text-decoration: none;
        font-size: 14px;
        font-weight: 500;
        color: var(--ink-muted);
        transition: color 150ms ease;
      }

      .nav-links a:hover {
        color: var(--ink);
      }

      .nav-actions {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        font-family: var(--font-sans);
        font-size: 15px;
        font-weight: 600;
        line-height: 1.2;
        text-decoration: none;
        padding: 12px 22px;
        border-radius: var(--radius-md);
        border: 1px solid transparent;
        cursor: pointer;
        white-space: nowrap;
        transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease, transform 150ms ease, box-shadow 150ms ease;
      }

      .btn-sm {
        font-size: 13.5px;
        padding: 8px 15px;
        border-radius: var(--radius-sm);
      }

      .btn-primary {
        background: linear-gradient(180deg, #be172e 0%, #920e21 100%);
        color: #ffffff;
        border-color: rgba(255, 255, 255, 0.12);
        box-shadow: 0 2px 10px rgba(168, 20, 40, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.16);
      }

      .btn-primary:hover {
        background: linear-gradient(180deg, #cf1c35 0%, #a51226 100%);
        box-shadow: 0 6px 20px rgba(184, 22, 44, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.22);
        transform: translateY(-1px);
      }

      .btn-secondary {
        background: var(--surface-elevated);
        color: var(--ink);
        border-color: var(--border-strong);
      }

      .btn-secondary:hover {
        background: var(--surface-subtle);
        border-color: var(--champagne-soft);
      }

      /* ─── HERO WITH EDITORIAL CRIMSON LACQUER SPLASHES ─── */
      .hero {
        position: relative;
        padding-block: 76px 64px;
        isolation: isolate;
      }

      .hero-splash-stage {
        position: absolute;
        inset: 0 0 auto 0;
        height: min(680px, 78vh);
        z-index: -1;
        pointer-events: none;
        overflow: hidden;
        mask-image: linear-gradient(to bottom, transparent 0%, #000 10%, #000 72%, transparent 100%);
        -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 10%, #000 72%, transparent 100%);
      }

      .hero-splash-stage picture,
      .hero-splash-stage img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center top;
        display: block;
        opacity: 0.88;
      }

      /* Preserve pristine calm obsidian core behind typography */
      .hero-splash-stage::after {
        content: '';
        position: absolute;
        inset: 0;
        background: radial-gradient(
          ellipse 54% 72% at 50% 40%,
          rgba(10, 9, 14, 0.88) 0%,
          rgba(10, 9, 14, 0.52) 60%,
          rgba(10, 9, 14, 0.08) 100%
        );
      }

      .hero-copy {
        max-width: 840px;
        margin-inline: auto;
        text-align: center;
      }

      .hero-title {
        margin: 0;
        font-family: var(--font-serif);
        font-size: clamp(2.4rem, 5.1vw, 3.95rem);
        font-weight: 700;
        line-height: 1.05;
        letter-spacing: -0.015em;
        color: var(--ink);
        text-wrap: balance;
      }

      .hero-title em {
        font-style: italic;
        font-weight: 600;
        color: var(--crimson-bright);
      }

      .hero-lead {
        margin: 22px auto 0;
        max-width: 640px;
        font-size: clamp(1rem, 1.45vw, 1.12rem);
        line-height: 1.66;
        color: var(--ink-muted);
        text-wrap: pretty;
      }

      .hero-lead code {
        font-family: var(--font-mono);
        font-size: 0.88em;
        color: var(--ink);
        background: rgba(244, 241, 238, 0.07);
        border: 1px solid var(--border);
        padding: 1px 6px;
        border-radius: 4px;
      }

      .hero-cta-row {
        margin-top: 30px;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 12px;
      }

      .hero-meta {
        margin: 18px 0 0;
        font-family: var(--font-mono);
        font-size: 12.5px;
        color: var(--ink-subtle);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 8px 14px;
      }

      .hero-meta a {
        color: var(--champagne);
        text-decoration: underline;
        text-decoration-color: rgba(212, 175, 122, 0.45);
        text-underline-offset: 3px;
      }

      .hero-meta a:hover {
        color: var(--ink);
        text-decoration-color: var(--ink);
      }

      .app-showcase {
        margin: 50px auto 0;
        max-width: 1080px;
      }

      .app-frame {
        border-radius: var(--radius-lg);
        background: #09090d;
        border: 1px solid rgba(244, 241, 238, 0.13);
        box-shadow: var(--shadow-frame);
        overflow: hidden;
      }

      .app-frame-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 16px;
        background: #111018;
        border-bottom: 1px solid rgba(244, 241, 238, 0.08);
        font-family: var(--font-mono);
        font-size: 12px;
        color: var(--ink-subtle);
      }

      .app-frame-title {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
        color: var(--ink-muted);
      }

      .app-frame-dots {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        flex-shrink: 0;
      }

      .app-frame-dot {
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: #2b293a;
      }

      .app-frame-dot-ruby {
        background: #a81428;
      }

      .app-frame picture,
      .app-frame img {
        display: block;
        width: 100%;
        height: auto;
      }

      .app-caption {
        margin-top: 14px;
        text-align: center;
        font-size: 13.5px;
        color: var(--ink-subtle);
      }

      /* ─── PROOF METRICS STRIP ─── */
      .metrics-section {
        border-block: 1px solid var(--border);
        background: var(--surface);
      }

      .metrics-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }

      .metric-item {
        padding: 28px 24px;
        border-right: 1px solid var(--border);
      }

      .metric-item:first-child {
        padding-left: 0;
      }

      .metric-item:last-child {
        padding-right: 0;
        border-right: 0;
      }

      .metric-value {
        margin: 0;
        font-family: var(--font-serif);
        font-size: 28px;
        font-weight: 700;
        line-height: 1.15;
        letter-spacing: -0.01em;
        color: var(--ink);
      }

      .metric-desc {
        margin: 6px 0 0;
        font-size: 13.5px;
        line-height: 1.5;
        color: var(--ink-muted);
      }

      /* ─── SECTION HEADERS ─── */
      .section {
        padding-block: 82px;
      }

      .section-alt {
        background: var(--surface);
        border-block: 1px solid var(--border);
      }

      .section-head {
        max-width: 700px;
        margin-bottom: 42px;
      }

      .section-kicker {
        margin: 0 0 10px;
        font-family: var(--font-mono);
        font-size: 11.5px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: var(--champagne);
      }

      .section-title {
        margin: 0;
        font-family: var(--font-serif);
        font-size: clamp(2rem, 3.6vw, 2.85rem);
        font-weight: 700;
        line-height: 1.09;
        letter-spacing: -0.01em;
        color: var(--ink);
        text-wrap: balance;
      }

      .section-lead {
        margin: 14px 0 0;
        font-size: 16px;
        color: var(--ink-muted);
      }

      /* ─── FEATURES EDITORIAL GRID ─── */
      .features-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        border-top: 1px solid var(--border);
      }

      .feature-item {
        padding: 30px 30px 30px 0;
        border-bottom: 1px solid var(--border);
      }

      .feature-item:nth-child(even) {
        padding-left: 34px;
        padding-right: 0;
        border-left: 1px solid var(--border);
      }

      .feature-num {
        display: inline-block;
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.06em;
        color: var(--champagne);
        margin-bottom: 9px;
      }

      .feature-title {
        margin: 0;
        font-family: var(--font-serif);
        font-size: 23px;
        font-weight: 700;
        line-height: 1.2;
        color: var(--ink);
      }

      .feature-copy {
        margin: 9px 0 0;
        font-size: 14.5px;
        line-height: 1.65;
        color: var(--ink-muted);
      }

      .feature-copy code {
        font-family: var(--font-mono);
        font-size: 12.5px;
        background: var(--surface-elevated);
        border: 1px solid var(--border);
        padding: 1px 6px;
        border-radius: 4px;
        color: var(--ink);
      }

      /* ─── INTERACTIVE LINKGRABBER BEFORE / AFTER ─── */
      .demo-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 20px;
      }

      .scenario-group {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 8px;
      }

      .scenario-btn {
        font-family: var(--font-sans);
        font-size: 13.5px;
        font-weight: 600;
        padding: 9px 15px;
        border-radius: var(--radius-sm);
        border: 1px solid var(--border-strong);
        background: var(--bg);
        color: var(--ink-muted);
        cursor: pointer;
        transition: background-color 150ms ease, color 150ms ease, border-color 150ms ease;
      }

      .scenario-btn:hover {
        color: var(--ink);
        border-color: var(--champagne-soft);
      }

      .scenario-btn[aria-pressed='true'] {
        background: var(--crimson-btn);
        border-color: var(--crimson);
        color: #ffffff;
      }

      .pipeline-grid {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr);
        gap: 20px;
        align-items: stretch;
      }

      .pipeline-card {
        border-radius: var(--radius-md);
        border: 1px solid var(--border);
        background: var(--bg);
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }

      .pipeline-card-out {
        background: var(--surface-elevated);
        border-color: var(--border-crimson);
      }

      .pipeline-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 16px;
        border-bottom: 1px solid var(--border);
        background: rgba(255, 255, 255, 0.02);
        font-family: var(--font-mono);
        font-size: 11.5px;
        font-weight: 600;
        letter-spacing: 0.04em;
        color: var(--ink-subtle);
      }

      .pipeline-card-out .pipeline-head {
        color: var(--champagne);
        border-bottom-color: rgba(196, 25, 48, 0.24);
      }

      .raw-pre {
        margin: 0;
        padding: 18px 16px;
        font-family: var(--font-mono);
        font-size: 12.5px;
        line-height: 1.72;
        color: #d6d4e3;
        overflow-x: auto;
        white-space: pre-wrap;
        word-break: break-all;
        flex: 1;
      }

      .parsed-body {
        padding: 18px 16px;
        display: flex;
        flex-direction: column;
        gap: 14px;
        flex: 1;
      }

      .parsed-pkg-head {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
      }

      .parsed-pkg-name {
        margin: 0;
        font-family: var(--font-serif);
        font-size: 22px;
        font-weight: 700;
        color: var(--ink);
      }

      .parsed-route {
        font-family: var(--font-mono);
        font-size: 12px;
        color: #f8b4be;
        background: var(--crimson-tint);
        border: 1px solid var(--border-crimson);
        padding: 2px 9px;
        border-radius: 4px;
      }

      .parsed-files {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .parsed-file {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 12px;
        border-radius: var(--radius-sm);
        border: 1px solid var(--border);
        background: var(--bg);
        font-size: 13.5px;
      }

      .parsed-file-name {
        font-family: var(--font-mono);
        font-size: 12.5px;
        font-weight: 600;
        color: var(--ink);
      }

      .parsed-file-meta {
        font-family: var(--font-mono);
        font-size: 12px;
        color: var(--ink-muted);
      }

      .parsed-summary {
        margin: 0;
        padding-top: 12px;
        border-top: 1px solid var(--border);
        display: flex;
        flex-wrap: wrap;
        gap: 8px 18px;
        font-family: var(--font-mono);
        font-size: 12px;
        color: var(--emerald);
      }

      /* ─── COMPARISON TABLE (CONTAINER QUERY RESPONSIVE) ─── */
      .table-shell {
        container-type: inline-size;
        border-radius: var(--radius-md);
        border: 1px solid var(--border);
        background: var(--surface);
        overflow: hidden;
      }

      .compare-table {
        width: 100%;
        border-collapse: collapse;
        text-align: left;
      }

      .compare-table thead th {
        padding: 15px 20px;
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--ink-subtle);
        background: var(--surface-elevated);
        border-bottom: 1px solid var(--border);
      }

      .compare-table thead th.col-bd {
        color: var(--ink);
        border-top: 2px solid var(--crimson);
      }

      .compare-table tbody th,
      .compare-table tbody td {
        padding: 15px 20px;
        border-bottom: 1px solid var(--border);
        font-size: 14.5px;
        vertical-align: top;
      }

      .compare-table tbody tr:last-child th,
      .compare-table tbody tr:last-child td {
        border-bottom: 0;
      }

      .compare-table tbody th {
        font-weight: 600;
        color: var(--ink);
        width: 26%;
      }

      .compare-table tbody td.col-bd {
        color: var(--ink);
        font-weight: 500;
        background: rgba(184, 22, 44, 0.055);
      }

      .compare-table tbody td.col-jd {
        color: var(--ink-muted);
      }

      .status-yes {
        color: var(--emerald);
        font-weight: 700;
        margin-right: 6px;
      }

      @container (width < 640px) {
        .compare-table thead {
          display: none;
        }

        .compare-table,
        .compare-table tbody,
        .compare-table tr,
        .compare-table th,
        .compare-table td {
          display: block;
          width: 100%;
        }

        .compare-table tbody tr {
          padding: 14px 16px;
          border-bottom: 1px solid var(--border);
        }

        .compare-table tbody tr:last-child {
          border-bottom: 0;
        }

        .compare-table tbody th {
          width: 100%;
          padding: 0 0 8px;
          border: 0;
          font-size: 15px;
        }

        .compare-table tbody td {
          padding: 6px 0;
          border: 0;
          background: transparent !important;
        }

        .compare-table tbody td::before {
          content: attr(data-label);
          display: block;
          font-family: var(--font-mono);
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--champagne);
          margin-bottom: 2px;
        }
      }

      /* ─── MULTI-OS DOWNLOAD TABS + CRIMSON LACQUER RIBBON BACKDROP ─── */
      .download-section {
        position: relative;
        isolation: isolate;
        background: var(--bg);
        padding-bottom: 168px;
      }

      .cta-ribbon-stage {
        position: absolute;
        inset: auto 0 0 0;
        height: 360px;
        z-index: -1;
        pointer-events: none;
        overflow: hidden;
        mask-image: linear-gradient(to bottom, transparent 0%, #000 28%, #000 100%);
        -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 28%, #000 100%);
      }

      .cta-ribbon-stage picture,
      .cta-ribbon-stage img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center bottom;
        display: block;
        opacity: 0.94;
      }

      .os-tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        border-bottom: 1px solid var(--border);
        padding-bottom: 14px;
        margin-bottom: 22px;
      }

      .os-tab {
        font-family: var(--font-sans);
        font-size: 14px;
        font-weight: 600;
        padding: 9px 18px;
        border-radius: var(--radius-sm);
        border: 1px solid var(--border-strong);
        background: var(--bg);
        color: var(--ink-muted);
        cursor: pointer;
        transition: background-color 150ms ease, color 150ms ease, border-color 150ms ease;
      }

      .os-tab:hover {
        color: var(--ink);
        border-color: var(--champagne-soft);
      }

      .os-tab[aria-selected='true'] {
        background: var(--crimson-btn);
        border-color: var(--crimson);
        color: #ffffff;
      }

      .os-panel {
        border-radius: var(--radius-md);
        border: 1px solid var(--border);
        background: rgba(17, 16, 24, 0.92);
        backdrop-filter: blur(8px);
        padding: 28px;
      }

      .os-panel[hidden='until-found'] {
        padding: 0;
        border: 0;
        margin: 0;
        background: transparent;
        backdrop-filter: none;
      }

      .os-panel-grid {
        display: grid;
        grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
        gap: 28px;
        align-items: start;
      }

      .os-panel h3 {
        margin: 0;
        font-family: var(--font-serif);
        font-size: 26px;
        font-weight: 700;
        color: var(--ink);
      }

      .os-panel p {
        margin: 8px 0 0;
        font-size: 14.5px;
        color: var(--ink-muted);
      }

      .os-bullets {
        margin: 16px 0 0;
        padding-left: 18px;
        color: var(--ink-muted);
        font-size: 14px;
      }

      .os-bullets li + li {
        margin-top: 6px;
      }

      .os-actions {
        margin-top: 22px;
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }

      .cli-box {
        border-radius: var(--radius-md);
        background: var(--bg-deep);
        border: 1px solid var(--border);
        overflow: hidden;
      }

      .cli-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 14px;
        background: var(--surface-elevated);
        border-bottom: 1px solid var(--border);
        font-family: var(--font-mono);
        font-size: 11.5px;
        color: var(--ink-subtle);
      }

      .copy-btn {
        font-family: var(--font-mono);
        font-size: 11.5px;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: 4px;
        border: 1px solid var(--border-strong);
        background: transparent;
        color: var(--ink);
        cursor: pointer;
        transition: background-color 140ms ease, border-color 140ms ease;
      }

      .copy-btn:hover {
        background: var(--crimson-tint);
        border-color: var(--crimson);
      }

      .cli-pre {
        margin: 0;
        padding: 16px 14px;
        font-family: var(--font-mono);
        font-size: 12.5px;
        line-height: 1.72;
        color: var(--ink);
        overflow-x: auto;
      }

      /* ─── FAQ ACCORDION ─── */
      .faq-list {
        border-top: 1px solid var(--border);
        max-width: 820px;
      }

      .faq-item {
        border-bottom: 1px solid var(--border);
      }

      .faq-item summary {
        list-style: none;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 20px 0;
        font-family: var(--font-serif);
        font-size: 22px;
        font-weight: 700;
        color: var(--ink);
        cursor: pointer;
      }

      .faq-item summary::-webkit-details-marker {
        display: none;
      }

      .faq-item summary::after {
        content: '+';
        font-family: var(--font-mono);
        font-size: 18px;
        font-weight: 400;
        color: var(--champagne);
        flex-shrink: 0;
      }

      .faq-item[open] summary::after {
        content: '−';
        color: var(--crimson-bright);
      }

      .faq-answer {
        padding: 0 0 22px;
        font-size: 15px;
        line-height: 1.68;
        color: var(--ink-muted);
        max-width: 72ch;
      }

      .faq-answer code {
        font-family: var(--font-mono);
        font-size: 13px;
        background: var(--surface-elevated);
        border: 1px solid var(--border);
        padding: 1px 6px;
        border-radius: 4px;
        color: var(--ink);
      }

      /* ─── FOOTER ─── */
      .site-footer {
        border-top: 1px solid var(--border);
        background: var(--bg-deep);
        padding-block: 36px;
        font-size: 13.5px;
        color: var(--ink-subtle);
      }

      .footer-inner {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
      }

      .footer-brand {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        color: var(--ink-muted);
      }

      .footer-brand img {
        width: 24px;
        height: 24px;
        border-radius: 6px;
      }

      .footer-links {
        display: flex;
        flex-wrap: wrap;
        gap: 20px;
      }

      .footer-links a {
        text-decoration: none;
        color: var(--ink-muted);
        transition: color 140ms ease;
      }

      .footer-links a:hover {
        color: var(--ink);
        text-decoration: underline;
        text-underline-offset: 3px;
      }

      /* ─── RESPONSIVE ─── */
      @media (max-width: 960px) {
        .metrics-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .metric-item {
          padding: 22px 18px;
        }

        .metric-item:nth-child(odd) {
          padding-left: 0;
        }

        .metric-item:nth-child(even) {
          border-right: 0;
          padding-right: 0;
        }

        .metric-item:nth-child(1),
        .metric-item:nth-child(2) {
          border-bottom: 1px solid var(--border);
        }

        .pipeline-grid,
        .os-panel-grid {
          grid-template-columns: minmax(0, 1fr);
        }
      }

      @media (max-width: 760px) {
        .nav-links {
          display: none;
        }

        .hero {
          padding-block: 48px 44px;
        }

        .hero-splash-stage picture,
        .hero-splash-stage img {
          opacity: 0.38;
        }

        .section {
          padding-block: 58px;
        }

        .features-grid {
          grid-template-columns: minmax(0, 1fr);
        }

        .feature-item,
        .feature-item:nth-child(even) {
          padding: 24px 0;
          border-left: 0;
        }

        .os-panel {
          padding: 20px;
        }
      }

      @media (max-width: 520px) {
        .container {
          width: min(1120px, 100% - 32px);
        }

        .metrics-grid {
          grid-template-columns: minmax(0, 1fr);
        }

        .metric-item {
          padding: 18px 0;
          border-right: 0;
          border-bottom: 1px solid var(--border);
        }

        .metric-item:last-child {
          border-bottom: 0;
        }

        .nav-actions .btn-secondary {
          display: none;
        }
      }

      @media (forced-colors: active) {
        .btn-primary,
        .os-tab[aria-selected='true'],
        .scenario-btn[aria-pressed='true'] {
          background: Highlight;
          color: HighlightText;
          border: 1px solid ButtonText;
        }

        .hero-splash-stage,
        .cta-ribbon-stage {
          display: none;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        html {
          scroll-behavior: auto;
        }

        *,
        *::before,
        *::after {
          transition: none !important;
        }
      }
    </style>
  </head>
  <body>
    <a class="skip-link" href="#main">Aller au contenu principal</a>

    <header class="site-header">
      <div class="container header-inner">
        <a class="brand-link" href="#top" aria-label="BloodDownloader, retour en haut">
          <picture>
            <source srcset="./blooddownloader-icon.webp" type="image/webp" />
            <img src="./blooddownloader-icon.png" alt="" width="30" height="30" decoding="async" />
          </picture>
          <span><span class="brand-accent">Blood</span>Downloader</span>
        </a>

        <nav class="nav-links" aria-label="Navigation principale">
          <a href="#fonctionnalites">Fonctionnalités</a>
          <a href="#exemple">En pratique</a>
          <a href="#comparatif">Comparatif</a>
          <a href="#telecharger">Télécharger</a>
        </nav>

        <div class="nav-actions">
          <a class="btn btn-secondary btn-sm" href="./app/">Démo web</a>
          <a class="btn btn-primary btn-sm" href="#telecharger">Télécharger</a>
        </div>
      </div>
    </header>

    <main id="main">
      <!-- HERO -->
      <section id="top" class="hero">
        <div class="hero-splash-stage" aria-hidden="true">
          <picture>
            <source srcset="./hero-splash.webp" type="image/webp" />
            <img src="./hero-splash.jpg" alt="" width="1344" height="756" decoding="async" />
          </picture>
        </div>

        <div class="container">
          <div class="hero-copy">
            <h1 class="hero-title">
              Téléchargez à pleine vitesse.<br />
              Sans Java, <em>sans lourdeur.</em>
            </h1>
            <p class="hero-lead">
              BloodDownloader est un gestionnaire de téléchargements natif écrit en <strong>Blood</strong>
              (binaire de 2,3 Mo) pour Linux, macOS et Windows. Collez vos liens en vrac ou ouvrez un conteneur
              <code>.dlc</code> : il nettoie les traqueurs, fusionne les miroirs de secours, télécharge en
              parallèle sur plusieurs segments et vérifie chaque fichier en SHA-256 + BLAKE3.
            </p>
            <div class="hero-cta-row">
              <a class="btn btn-primary" href="https://github.com/t12lve/Rdownloader/releases/latest/download/BloodDownloader-Setup-x64.exe">
                Télécharger pour Windows (.exe)
              </a>
              <a class="btn btn-secondary" href="./app/">
                Tester l’application en direct →
              </a>
            </div>
            <p class="hero-meta">
              <span>v${version}</span>
              <span>·</span>
              <span>Windows .exe · Linux .deb · macOS .dmg</span>
              <span>·</span>
              <span>MIT / Apache-2.0</span>
              <span>·</span>
              <a href="#telecharger">Tous les installeurs</a>
              <span>·</span>
              <a href="https://github.com/t12lve/Rdownloader" target="_blank" rel="noopener noreferrer">GitHub</a>
            </p>
          </div>

          <figure class="app-showcase">
            <div class="app-frame">
              <div class="app-frame-bar" aria-hidden="true">
                <span class="app-frame-dots">
                  <span class="app-frame-dot app-frame-dot-ruby"></span>
                  <span class="app-frame-dot"></span>
                  <span class="app-frame-dot"></span>
                </span>
                <span class="app-frame-title">blooddownloader — Téléchargements actifs · 149 hébergeurs</span>
                <span>v${version}</span>
              </div>
              <picture>
                <source srcset="./app-preview.webp" type="image/webp" />
                <img
                  src="./app-preview.png"
                  alt="Interface BloodDownloader téléchargeant Ubuntu 26.04 ISO sur 8 segments parallèles et Blender 4.4 Assets sur 1Fichier avec vérification SHA-256"
                  width="1440"
                  height="860"
                  fetchpriority="high"
                  decoding="async"
                />
              </picture>
            </div>
            <figcaption class="app-caption">
              File multi-segments en direct (Ubuntu ISO 8 segments, archives 1Fichier + Gofile), presse-papiers actif et 149 hébergeurs intégrés.
            </figcaption>
          </figure>
        </div>
      </section>

      <!-- KEY PROOF METRICS -->
      <section class="metrics-section" aria-label="Chiffres clés">
        <div class="container">
          <div class="metrics-grid">
            <div class="metric-item">
              <p class="metric-value">0 Mo de JVM</p>
              <p class="metric-desc">Binaire natif Blood (2,3 Mo). Ouverture instantanée, sans Java ni publicité.</p>
            </div>
            <div class="metric-item">
              <p class="metric-value">149 hébergeurs</p>
              <p class="metric-desc">1Fichier, Gofile, MEGA, Pixeldrain, Real-Debrid, HuggingFace Hub, GitHub…</p>
            </div>
            <div class="metric-item">
              <p class="metric-value">Multi-segments</p>
              <p class="metric-desc">Requêtes HTTP Range parallèles + intégrité SHA-256 et BLAKE3.</p>
            </div>
            <div class="metric-item">
              <p class="metric-value">20 langues &amp; MCP</p>
              <p class="metric-desc">Support RTL complet et serveur MCP stdio pour Claude Desktop et Cursor.</p>
            </div>
          </div>
        </div>
      </section>

      <!-- CONCRETE FEATURES -->
      <section id="fonctionnalites" class="section">
        <div class="container">
          <div class="section-head">
            <p class="section-kicker">Ce que fait le logiciel</p>
            <h2 class="section-title">Taillé pour récupérer vos fichiers vite, proprement et sans surveillance.</h2>
            <p class="section-lead">
              Chaque module automatise une corvée habituelle des téléchargements volumineux, sans installer de JVM ni d’offre tierce.
            </p>
          </div>

          <div class="features-grid">
            <article class="feature-item">
              <span class="feature-num">01</span>
              <h3 class="feature-title">Collecteur de liens intelligent</h3>
              <p class="feature-copy">
                Copiez un message entier de forum ou du HTML brut : BloodDownloader extrait les URLs valides, retire les
                traqueurs (<code>utm_*</code>, <code>fbclid</code>, <code>gclid</code>), supprime les doublons et regroupe
                automatiquement les archives multi-parties (<code>.part1.rar</code>, <code>.7z.001</code>).
              </p>
            </article>

            <article class="feature-item">
              <span class="feature-num">02</span>
              <h3 class="feature-title">Fusion automatique des miroirs</h3>
              <p class="feature-copy">
                Si un même fichier apparaît sur 1Fichier et Gofile, il est regroupé sur une seule ligne. Dès qu’un serveur
                coupe ou atteint son quota, le transfert reprend sans intervention sur le miroir de secours.
              </p>
            </article>

            <article class="feature-item">
              <span class="feature-num">03</span>
              <h3 class="feature-title">HTTP Range, SHA-256 &amp; anti-veille</h3>
              <p class="feature-copy">
                Le benchmark intégré mesure votre stockage et calibre trois profils (Discret, Moyen, Max). Les fichiers sont
                vérifiés en SHA-256 + BLAKE3 et votre machine reste éveillée uniquement tant qu’un transfert tourne.
              </p>
            </article>

            <article class="feature-item">
              <span class="feature-num">04</span>
              <h3 class="feature-title">Règles Packagizer &amp; extraction auto</h3>
              <p class="feature-copy">
                Triez automatiquement vos <code>.iso</code>, archives ou modèles IA (<code>.gguf</code>) dans les bons dossiers,
                filtrez les fichiers publicitaires <code>.nfo</code> et lancez l’extraction dès la fin du téléchargement.
              </p>
            </article>

            <article class="feature-item">
              <span class="feature-num">05</span>
              <h3 class="feature-title">Conteneurs JDownloader natifs</h3>
              <p class="feature-copy">
                Ouvrez et exportez directement les fichiers <code>.dlc</code>, <code>.crawljob</code>, <code>.meta4</code>,
                <code>.metalink</code>, <code>.ccf</code>, <code>.rsdf</code> et <code>.jdc</code>. Sous Windows, les associations
                de fichiers sont enregistrées dès l’installation.
              </p>
            </article>

            <article class="feature-item">
              <span class="feature-num">06</span>
              <h3 class="feature-title">Serveur MCP &amp; bilans annuels</h3>
              <p class="feature-copy">
                Exécutez <code>blooddownloader --mcp</code> pour piloter votre file en JSON-RPC 2.0 depuis Claude Desktop,
                Cursor ou VS Code (7 outils stdio), et exportez vos statistiques mensuelles de volume en PNG.
              </p>
            </article>
          </div>
        </div>
      </section>

      <!-- INTERACTIVE LINKGRABBER BEFORE / AFTER -->
      <section id="exemple" class="section section-alt">
        <div class="container">
          <div class="demo-toolbar">
            <div>
              <p class="section-kicker">En pratique</p>
              <h2 class="section-title">Collez du texte en vrac. Obtenez un paquet prêt à partir.</h2>
            </div>

            <div class="scenario-group" role="group" aria-label="Choisir un exemple LinkGrabber">
              <button type="button" class="scenario-btn" data-scenario="archive" aria-pressed="true">
                Archive multi-miroirs (.rar)
              </button>
              <button type="button" class="scenario-btn" data-scenario="iso" aria-pressed="false">
                Image ISO + SHA-256
              </button>
            </div>
          </div>

          <div class="pipeline-grid">
            <div class="pipeline-card">
              <div class="pipeline-head">
                <span>ENTRÉE PRESSE-PAPIERS (BRUTE)</span>
                <span id="demo-in-count">6 lignes copiées</span>
              </div>
              <pre class="raw-pre" id="demo-raw">https://1fichier.com/?b44p1&amp;utm_source=forum&amp;fbclid=99a#top
https://gofile.io/d/b44p1/Blender_4.4_Studio_Assets.part1.rar
https://1fichier.com/?b44p1&amp;utm_source=forum
https://1fichier.com/?b44p2&amp;utm_medium=share
https://gofile.io/d/b44p2/Blender_4.4_Studio_Assets.part2.rar
https://rapidgator.net/file/pub91/LISEZMOI_SPAM.nfo</pre>
            </div>

            <div class="pipeline-card pipeline-card-out">
              <div class="pipeline-head">
                <span>PAQUET GÉNÉRÉ PAR BLOODDOWNLOADER</span>
                <span id="demo-out-badge">Extraction auto · 6 segments</span>
              </div>
              <div class="parsed-body">
                <div class="parsed-pkg-head">
                  <h3 class="parsed-pkg-name" id="demo-pkg-name">Blender 4.4 Studio Assets</h3>
                  <span class="parsed-route" id="demo-route">Dossier : Archives multi-parties/</span>
                </div>
                <ul class="parsed-files" id="demo-files">
                  <li class="parsed-file">
                    <span class="parsed-file-name">Blender_4.4_Studio_Assets.part1.rar</span>
                    <span class="parsed-file-meta">1Fichier + Gofile (2 miroirs) · 610 Mo</span>
                  </li>
                  <li class="parsed-file">
                    <span class="parsed-file-name">Blender_4.4_Studio_Assets.part2.rar</span>
                    <span class="parsed-file-meta">1Fichier + Gofile (2 miroirs) · 610 Mo</span>
                  </li>
                </ul>
                <p class="parsed-summary" id="demo-summary">
                  <span>✓ 2 traqueurs retirés</span>
                  <span>✓ 1 doublon supprimé</span>
                  <span>✓ 2 miroirs fusionnés</span>
                  <span>✓ LISEZMOI_SPAM.nfo filtré</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- COMPARISON TABLE -->
      <section id="comparatif" class="section">
        <div class="container">
          <div class="section-head">
            <p class="section-kicker">Comparatif concret</p>
            <h2 class="section-title">Pourquoi passer de JDownloader 2 à BloodDownloader ?</h2>
            <p class="section-lead">
              Même confort sur les gros transferts et les conteneurs <code>.dlc</code>, sans la machine virtuelle Java ni l’installeur publicitaire.
            </p>
          </div>

          <div class="table-shell">
            <table class="compare-table">
              <caption class="sr-only">Comparaison entre BloodDownloader et JDownloader 2</caption>
              <thead>
                <tr>
                  <th scope="col">Critère</th>
                  <th scope="col" class="col-bd">BloodDownloader (Blood natif)</th>
                  <th scope="col">JDownloader 2</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Runtime &amp; démarrage</th>
                  <td class="col-bd" data-label="BloodDownloader"><span class="status-yes" aria-hidden="true">✓</span>Binaire natif Blood (2,3 Mo), ouverture instantanée sans JVM</td>
                  <td class="col-jd" data-label="JDownloader 2">Machine virtuelle Java (JVM) obligatoire</td>
                </tr>
                <tr>
                  <th scope="row">Mémoire vive</th>
                  <td class="col-bd" data-label="BloodDownloader"><span class="status-yes" aria-hidden="true">✓</span>Empreinte légère, conçu pour tourner en fond sans ralentir le PC</td>
                  <td class="col-jd" data-label="JDownloader 2">Plusieurs centaines de Mo de RAM occupés par la JVM</td>
                </tr>
                <tr>
                  <th scope="row">Installeur &amp; transparence</th>
                  <td class="col-bd" data-label="BloodDownloader"><span class="status-yes" aria-hidden="true">✓</span>100 % open source (MIT / Apache-2.0), zéro adware, zéro télémétrie</td>
                  <td class="col-jd" data-label="JDownloader 2">Installeur principal livré avec offres tierces (sauf build sans pub)</td>
                </tr>
                <tr>
                  <th scope="row">Conteneurs pris en charge</th>
                  <td class="col-bd" data-label="BloodDownloader"><span class="status-yes" aria-hidden="true">✓</span>.dlc, .crawljob, .meta4, .metalink, .ccf, .rsdf, .jdc</td>
                  <td class="col-jd" data-label="JDownloader 2">.dlc, .crawljob, .ccf, .rsdf</td>
                </tr>
                <tr>
                  <th scope="row">Automatisation IA (MCP)</th>
                  <td class="col-bd" data-label="BloodDownloader"><span class="status-yes" aria-hidden="true">✓</span>Serveur MCP stdio intégré (7 outils JSON-RPC 2.0)</td>
                  <td class="col-jd" data-label="JDownloader 2">Absent nativement</td>
                </tr>
                <tr>
                  <th scope="row">Désinstallation Windows</th>
                  <td class="col-bd" data-label="BloodDownloader"><span class="status-yes" aria-hidden="true">✓</span>Entrée standard Paramètres &gt; Applications + nettoyage du registre</td>
                  <td class="col-jd" data-label="JDownloader 2">Désinstalleur Java dédié</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- MULTI-OS DOWNLOAD SECTION WITH CRIMSON LACQUER RIBBON -->
      <section id="telecharger" class="section section-alt download-section">
        <div class="cta-ribbon-stage" aria-hidden="true">
          <picture>
            <source srcset="./cta-ribbon.webp" type="image/webp" />
            <img src="./cta-ribbon.jpg" alt="" width="1344" height="756" decoding="async" />
          </picture>
        </div>

        <div class="container">
          <div class="section-head">
            <p class="section-kicker">Installation</p>
            <h2 class="section-title">Installez BloodDownloader sur votre machine.</h2>
            <p class="section-lead">
              Choisissez votre système ou ouvrez directement la <a href="./app/" style="color: var(--champagne); text-decoration: underline; text-underline-offset: 3px;">démo web interactive</a> dans votre navigateur.
            </p>
          </div>

          <div class="os-tabs" role="tablist" aria-label="Système d'exploitation">
            <button type="button" class="os-tab" role="tab" id="tab-windows" aria-controls="panel-windows" aria-selected="true" tabindex="0">
              Windows (x64)
            </button>
            <button type="button" class="os-tab" role="tab" id="tab-linux" aria-controls="panel-linux" aria-selected="false" tabindex="-1">
              Linux (x64)
            </button>
            <button type="button" class="os-tab" role="tab" id="tab-macos" aria-controls="panel-macos" aria-selected="false" tabindex="-1">
              macOS (Apple Silicon)
            </button>
          </div>

          <!-- Windows Panel -->
          <div id="panel-windows" class="os-panel" role="tabpanel" aria-labelledby="tab-windows">
            <div class="os-panel-grid">
              <div>
                <h3>Installeur Windows x64 (.exe) — v${version}</h3>
                <p>
                  Installeur NSIS compilé installant <code>BloodDownloader.exe</code> (interface Dracula locale sans console)
                  et <code>blooddownloader-cli.exe</code> (CLI + MCP) dans <code>C:\\Program Files\\BloodDownloader</code>.
                </p>
                <ul class="os-bullets">
                  <li>Vrai exécutable natif Windows x64 avec icône rubis embarquée</li>
                  <li>Associe automatiquement <code>.dlc</code>, <code>.crawljob</code>, <code>.meta4</code>, <code>.ccf</code> et <code>.rsdf</code></li>
                  <li>Anti-veille natif Win32 &amp; désinstalleur standard Paramètres &gt; Applications</li>
                </ul>
                <div class="os-actions">
                  <a class="btn btn-primary" href="https://github.com/t12lve/Rdownloader/releases/latest/download/BloodDownloader-Setup-x64.exe">
                    Télécharger BloodDownloader-Setup-x64.exe
                  </a>
                  <a class="btn btn-secondary" href="https://github.com/t12lve/Rdownloader/releases/latest/download/BloodDownloader-windows-x64-portable.zip">
                    Version portable (.zip)
                  </a>
                </div>
              </div>
              <div class="cli-box">
                <div class="cli-head">
                  <span>Installation silencieuse ou CLI / MCP (PowerShell)</span>
                  <button type="button" class="copy-btn" data-copy-target="cmd-win">Copier</button>
                </div>
                <pre class="cli-pre"><code id="cmd-win">.\\BloodDownloader-Setup-x64.exe /S
&amp; "C:\\Program Files\\BloodDownloader\\blooddownloader-cli.exe" --mcp</code></pre>
              </div>
            </div>
          </div>

          <!-- Linux Panel -->
          <div id="panel-linux" class="os-panel" role="tabpanel" aria-labelledby="tab-linux" hidden="until-found">
            <div class="os-panel-grid">
              <div>
                <h3>Paquet Linux .deb &amp; Archive universelle — v${version}</h3>
                <p>
                  Inclut le binaire natif compilé en <strong>Blood</strong> (<code>/usr/bin/blooddownloader</code>, 2,3 Mo),
                  l’application desktop locale (<code>/usr/bin/blooddownloader-app</code>), l’icône rubis et les associations MIME.
                </p>
                <ul class="os-bullets">
                  <li>Installeur natif Debian / Ubuntu / Mint (<code>.deb</code>) avec lanceur Bureau</li>
                  <li>Archive universelle (<code>.tar.gz</code> + <code>./install.sh</code>) pour Arch, Fedora, openSUSE</li>
                  <li>Zéro JVM — CLI native Blood &amp; serveur MCP : <code>blooddownloader --mcp</code></li>
                </ul>
                <div class="os-actions">
                  <a class="btn btn-primary" href="https://github.com/t12lve/Rdownloader/releases/latest/download/BloodDownloader-linux-x64.deb">
                    Télécharger BloodDownloader-linux-x64.deb
                  </a>
                  <a class="btn btn-secondary" href="https://github.com/t12lve/Rdownloader/releases/latest/download/BloodDownloader-linux-x64.tar.gz">
                    Archive universelle (.tar.gz)
                  </a>
                </div>
              </div>
              <div class="cli-box">
                <div class="cli-head">
                  <span>Ubuntu / Debian (.deb)</span>
                  <button type="button" class="copy-btn" data-copy-target="cmd-linux">Copier</button>
                </div>
                <pre class="cli-pre"><code id="cmd-linux">curl -LO https://github.com/t12lve/Rdownloader/releases/latest/download/BloodDownloader-linux-x64.deb
sudo apt install ./BloodDownloader-linux-x64.deb
blooddownloader --version</code></pre>
              </div>
            </div>
          </div>

          <!-- macOS Panel -->
          <div id="panel-macos" class="os-panel" role="tabpanel" aria-labelledby="tab-macos" hidden="until-found">
            <div class="os-panel-grid">
              <div>
                <h3>Image disque macOS (.dmg) Apple Silicon &amp; Intel — v${version}</h3>
                <p>
                  Image disque <code>.dmg</code> contenant le bundle natif <code>BloodDownloader.app</code> (icône rubis <code>.icns</code>,
                  interface Dracula embarquée, associations <code>.dlc/.crawljob</code> et serveur MCP).
                </p>
                <ul class="os-bullets">
                  <li>Glisser-déposer direct de <code>BloodDownloader.app</code> dans <code>Applications</code></li>
                  <li>Binaires Mach-O natifs dédiés Apple Silicon (M1–M4) et Intel x86_64</li>
                  <li>Compatible Claude Desktop et Cursor via <code>BloodDownloader --mcp</code></li>
                </ul>
                <div class="os-actions">
                  <a class="btn btn-primary" href="https://github.com/t12lve/Rdownloader/releases/latest/download/BloodDownloader-macos-arm64.dmg">
                    Télécharger macOS Apple Silicon (.dmg)
                  </a>
                  <a class="btn btn-secondary" href="https://github.com/t12lve/Rdownloader/releases/latest/download/BloodDownloader-macos-x64.dmg">
                    macOS Intel x64 (.dmg)
                  </a>
                </div>
              </div>
              <div class="cli-box">
                <div class="cli-head">
                  <span>Terminal macOS (premier lancement open source &amp; MCP)</span>
                  <button type="button" class="copy-btn" data-copy-target="cmd-mac">Copier</button>
                </div>
                <pre class="cli-pre"><code id="cmd-mac">xattr -dr com.apple.quarantine /Applications/BloodDownloader.app
/Applications/BloodDownloader.app/Contents/MacOS/BloodDownloader --mcp</code></pre>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- FAQ -->
      <section class="section">
        <div class="container">
          <div class="section-head">
            <p class="section-kicker">Questions fréquentes</p>
            <h2 class="section-title">En bref.</h2>
          </div>

          <div class="faq-list">
            <details class="faq-item" name="faq" open>
              <summary>Pourquoi BloodDownloader est-il compilé en Blood plutôt qu’en Java ?</summary>
              <div class="faq-answer">
                Le langage <strong>Blood</strong> compile directement en code machine natif via LLVM (binaire de 2,3 Mo)
                avec gestion explicite des effets (réseau, disque, tâches parallèles). Vous évitez toute JVM lourde en
                arrière-plan tout en profitant d’un démarrage instantané et d’une empreinte mémoire minimale.
              </div>
            </details>

            <details class="faq-item" name="faq">
              <summary>Le logiciel est-il gratuit et sans publicité ?</summary>
              <div class="faq-answer">
                Oui. BloodDownloader est entièrement libre (licence MIT / Apache-2.0), sans publicité dans l’installeur,
                sans traqueur et sans compte obligatoire. L’intégralité du code natif et des workflows est publique sur GitHub.
              </div>
            </details>

            <details class="faq-item" name="faq">
              <summary>Puis-je importer mes fichiers JDownloader (.dlc, .crawljob) ?</summary>
              <div class="faq-answer">
                Oui. BloodDownloader lit et exporte nativement les formats <code>.dlc</code>, <code>.crawljob</code>,
                <code>.meta4</code>, <code>.metalink</code>, <code>.ccf</code>, <code>.rsdf</code> et <code>.jdc</code>.
              </div>
            </details>

            <details class="faq-item" name="faq">
              <summary>Comment connecter Claude Desktop ou Cursor au serveur MCP ?</summary>
              <div class="faq-answer">
                Ajoutez la commande <code>blooddownloader --mcp</code> dans la configuration MCP de votre client IA.
                Sept outils JSON-RPC 2.0 sur <code>stdio</code> sont exposés pour analyser des liens, interroger les 149
                hébergeurs, tester vos règles Packagizer ou lire un conteneur.
              </div>
            </details>

            <details class="faq-item" name="faq">
              <summary>Comment désinstaller BloodDownloader sous Windows ?</summary>
              <div class="faq-answer">
                Comme n’importe quel programme Windows standard : <strong>Paramètres &gt; Applications &gt; BloodDownloader &gt; Désinstaller</strong>
                (ou <code>C:\\Program Files\\BloodDownloader\\Uninstall.cmd</code>). Tous les raccourcis, clés de registre et associations de fichiers sont retirés.
              </div>
            </details>
          </div>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="container footer-inner">
        <div class="footer-brand">
          <picture>
            <source srcset="./blooddownloader-icon.webp" type="image/webp" />
            <img src="./blooddownloader-icon.png" alt="" width="24" height="24" loading="lazy" decoding="async" />
          </picture>
          <span>BloodDownloader · v${version} · Natif en Blood · Licence MIT / Apache-2.0</span>
        </div>
        <div class="footer-links">
          <a href="./app/">Démo web</a>
          <a href="https://github.com/t12lve/Rdownloader/releases/latest" target="_blank" rel="noopener noreferrer">Releases</a>
          <a href="https://github.com/t12lve/Rdownloader" target="_blank" rel="noopener noreferrer">GitHub</a>
          <a href="#top">Haut de page</a>
        </div>
      </div>
    </footer>

    <script>
      (function () {
        // 1. Interactive LinkGrabber Before/After scenarios
        var scenarios = {
          archive: {
            inCount: '6 lignes copiées',
            raw: [
              'https://1fichier.com/?b44p1&utm_source=forum&fbclid=99a#top',
              'https://gofile.io/d/b44p1/Blender_4.4_Studio_Assets.part1.rar',
              'https://1fichier.com/?b44p1&utm_source=forum',
              'https://1fichier.com/?b44p2&utm_medium=share',
              'https://gofile.io/d/b44p2/Blender_4.4_Studio_Assets.part2.rar',
              'https://rapidgator.net/file/pub91/LISEZMOI_SPAM.nfo'
            ].join('\\n'),
            outBadge: 'Extraction auto · 6 segments',
            pkgName: 'Blender 4.4 Studio Assets',
            route: 'Dossier : Archives multi-parties/',
            files: [
              { name: 'Blender_4.4_Studio_Assets.part1.rar', meta: '1Fichier + Gofile (2 miroirs) · 610 Mo' },
              { name: 'Blender_4.4_Studio_Assets.part2.rar', meta: '1Fichier + Gofile (2 miroirs) · 610 Mo' }
            ],
            summary: ['✓ 2 traqueurs retirés', '✓ 1 doublon supprimé', '✓ 2 miroirs fusionnés', '✓ LISEZMOI_SPAM.nfo filtré']
          },
          iso: {
            inCount: '4 lignes copiées',
            raw: [
              'https://releases.ubuntu.com/26.04/ubuntu-26.04-desktop-amd64.iso?ref=newsletter',
              'https://mirror.eu.ubuntu.com/26.04/ubuntu-26.04-desktop-amd64.iso',
              'https://releases.ubuntu.com/26.04/SHA256SUMS.gpg',
              'https://releases.ubuntu.com/26.04/ubuntu-26.04-desktop-amd64.iso?ref=newsletter'
            ].join('\\n'),
            outBadge: 'Priorité haute · 8 segments · SHA-256',
            pkgName: 'Ubuntu 26.04 LTS Desktop',
            route: 'Dossier : Images ISO & Systèmes/',
            files: [
              { name: 'ubuntu-26.04-desktop-amd64.iso', meta: 'Ubuntu Mirrors (2 miroirs) · 3,2 Go' },
              { name: 'SHA256SUMS.gpg', meta: 'Ubuntu Mirrors · 813 Ko · Vérif. SHA-256' }
            ],
            summary: ['✓ Paramètre ref= retiré', '✓ 1 doublon supprimé', '✓ Miroir UE fusionné', '✓ Règle ISO appliquée']
          }
        };

        var scenarioBtns = document.querySelectorAll('[data-scenario]');
        var inCountEl = document.getElementById('demo-in-count');
        var rawEl = document.getElementById('demo-raw');
        var outBadgeEl = document.getElementById('demo-out-badge');
        var pkgNameEl = document.getElementById('demo-pkg-name');
        var routeEl = document.getElementById('demo-route');
        var filesEl = document.getElementById('demo-files');
        var summaryEl = document.getElementById('demo-summary');

        scenarioBtns.forEach(function (btn) {
          btn.addEventListener('click', function () {
            var key = btn.getAttribute('data-scenario');
            var data = scenarios[key];
            if (!data) return;
            scenarioBtns.forEach(function (b) {
              b.setAttribute('aria-pressed', String(b === btn));
            });
            inCountEl.textContent = data.inCount;
            rawEl.textContent = data.raw;
            outBadgeEl.textContent = data.outBadge;
            pkgNameEl.textContent = data.pkgName;
            routeEl.textContent = data.route;
            filesEl.textContent = '';
            data.files.forEach(function (f) {
              var li = document.createElement('li');
              li.className = 'parsed-file';
              var nameSpan = document.createElement('span');
              nameSpan.className = 'parsed-file-name';
              nameSpan.textContent = f.name;
              var metaSpan = document.createElement('span');
              metaSpan.className = 'parsed-file-meta';
              metaSpan.textContent = f.meta;
              li.appendChild(nameSpan);
              li.appendChild(metaSpan);
              filesEl.appendChild(li);
            });
            summaryEl.textContent = '';
            data.summary.forEach(function (s) {
              var span = document.createElement('span');
              span.textContent = s;
              summaryEl.appendChild(span);
            });
          });
        });

        // 2. Accessible OS Tabs with keyboard navigation & hidden="until-found" find-in-page support
        var tablist = document.querySelector('[role="tablist"]');
        var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
        var panels = Array.prototype.slice.call(document.querySelectorAll('[role="tabpanel"]'));

        function activateTab(tab, moveFocus) {
          tabs.forEach(function (t) {
            var selected = t === tab;
            t.setAttribute('aria-selected', String(selected));
            t.tabIndex = selected ? 0 : -1;
            var panelId = t.getAttribute('aria-controls');
            var panel = panelId ? document.getElementById(panelId) : null;
            if (panel) {
              if (selected) {
                panel.removeAttribute('hidden');
              } else {
                panel.setAttribute('hidden', 'until-found');
              }
            }
          });
          if (moveFocus) tab.focus();
        }

        tabs.forEach(function (tab) {
          tab.addEventListener('click', function () {
            activateTab(tab, false);
          });
        });

        if (tablist) {
          tablist.addEventListener('keydown', function (e) {
            var idx = tabs.indexOf(document.activeElement);
            if (idx === -1) return;
            var next = idx;
            if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
            else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
            else if (e.key === 'Home') next = 0;
            else if (e.key === 'End') next = tabs.length - 1;
            else return;
            e.preventDefault();
            activateTab(tabs[next], true);
          });
        }

        panels.forEach(function (panel) {
          panel.addEventListener('beforematch', function () {
            var tab = tabs.find(function (t) {
              return t.getAttribute('aria-controls') === panel.id;
            });
            if (tab) activateTab(tab, false);
          });
        });

        // 3. Copy CLI command buttons
        var copyButtons = document.querySelectorAll('[data-copy-target]');
        copyButtons.forEach(function (btn) {
          btn.addEventListener('click', function () {
            var targetId = btn.getAttribute('data-copy-target');
            var targetEl = targetId ? document.getElementById(targetId) : null;
            if (!targetEl) return;
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(targetEl.textContent || '');
            }
            var original = btn.textContent;
            btn.textContent = 'Copié';
            setTimeout(function () {
              btn.textContent = original;
            }, 1800);
          });
        });
      })();
    </script>
  </body>
</html>
`;
}

/**
 * Generates and triggers download of the lightweight Windows Installer bundle
 * (real compiled blooddownloader.ico + BloodDownloader-Setup.cmd + BloodDownloader-Setup.ps1 + blooddownloader.nsi + build script).
 */
export async function downloadWindowsInstallerZip(version = BLOODDOWNLOADER_VERSION): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder('BloodDownloader-Setup-Windows');
  if (!root) return;

  root.file('blooddownloader.ico', base64ToUint8Array(BLOODDOWNLOADER_ICO_BASE64));
  root.file('blooddownloader-logo.svg', BLOODDOWNLOADER_LOGO_SVG);
  root.file('BloodDownloader-Setup.cmd', buildWindowsCmdLauncher());
  root.file('BloodDownloader-Setup.ps1', buildWindowsPowerShellInstaller(version));
  root.file('blooddownloader.nsi', buildNsisInstallerScript(version));
  root.file('build-installer.ps1', buildWindowsBuildScript(version));
  root.file('README.txt', buildInstallerReadme(version));

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `BloodDownloader-Setup-Windows-v${version}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Generates and downloads a complete GitHub Pages /docs folder ZIP ready to push to GitHub.
 */
export async function downloadGitHubPagesZip(
  previewImageUrl: string,
  version = BLOODDOWNLOADER_VERSION
): Promise<void> {
  const zip = new JSZip();
  const docs = zip.folder('docs');
  if (!docs) return;

  docs.file('.nojekyll', '');
  docs.file('index.html', buildGitHubPagesHtml(version));
  docs.file('blooddownloader-logo.svg', BLOODDOWNLOADER_LOGO_SVG);
  docs.file('favicon.ico', base64ToUint8Array(BLOODDOWNLOADER_ICO_BASE64));

  // Embed real pre-built Windows installer ZIP inside docs/ so the CTA works immediately on GitHub Pages
  const instZip = new JSZip();
  const instRoot = instZip.folder('BloodDownloader-Setup-Windows');
  if (instRoot) {
    instRoot.file('blooddownloader.ico', base64ToUint8Array(BLOODDOWNLOADER_ICO_BASE64));
    instRoot.file('blooddownloader-logo.svg', BLOODDOWNLOADER_LOGO_SVG);
    instRoot.file('BloodDownloader-Setup.cmd', buildWindowsCmdLauncher());
    instRoot.file('BloodDownloader-Setup.ps1', buildWindowsPowerShellInstaller(version));
    instRoot.file('blooddownloader.nsi', buildNsisInstallerScript(version));
    instRoot.file('build-installer.ps1', buildWindowsBuildScript(version));
    instRoot.file('README.txt', buildInstallerReadme(version));
  }
  const instBytes = await instZip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  docs.file('BloodDownloader-Setup-Windows.zip', instBytes);

  const assetBase = previewImageUrl.replace(/[^/]+$/, '');
  for (const assetName of [
    'app-preview.png',
    'app-preview.webp',
    'blooddownloader-icon.png',
    'blooddownloader-icon.webp',
    'hero-splash.webp',
    'hero-splash.jpg',
    'cta-ribbon.webp',
    'cta-ribbon.jpg',
  ]) {
    try {
      const resp = await fetch(`${assetBase}${assetName}`);
      if (resp.ok) {
        docs.file(assetName, await resp.arrayBuffer());
      }
    } catch {
      // Skip fetch in offline unit-test environments
    }
  }

  zip.file('.github/workflows/deploy-pages.yml', buildGitHubActionsPagesYml());
  zip.file('.github/workflows/release-installer.yml', buildGitHubActionsReleaseYml());

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `blooddownloader-github-pages-v${version}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
