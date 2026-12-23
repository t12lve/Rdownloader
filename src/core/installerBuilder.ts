import JSZip from 'jszip';
import { RDOWNLOADER_LOGO_SVG } from '../components/RDownloaderLogo';
import { RDOWNLOADER_ICO_BASE64 } from './installerIconData';

export const RDOWNLOADER_VERSION = '1.0.0';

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
 * Installs into C:\Program Files\RDownloader, embeds rdownloader.ico,
 * registers classic Windows Uninstaller + file associations (.dlc, .crawljob, .meta4).
 */
export function buildNsisInstallerScript(version = RDOWNLOADER_VERSION): string {
  return `; RDownloader — Fast & Lightweight Native Windows Installer (NSIS 3+)
; Target: C:\\Program Files\\RDownloader + Classic Windows Uninstaller + Embedded Logo (.ico)
Unicode True
!include "MUI2.nsh"
!include "x64.nsh"

!define APP_NAME "RDownloader"
!define APP_VERSION "${version}"
!define APP_PUBLISHER "RDownloader Contributors"
!define APP_EXE "rdownloader.exe"
!define APP_ICON "rdownloader.ico"
!define UNINSTALL_KEY "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\RDownloader"

Name "\${APP_NAME} \${APP_VERSION}"
OutFile "..\\dist-installer\\RDownloader-Setup-x64.exe"
InstallDir "$PROGRAMFILES64\\\${APP_NAME}"
InstallDirRegKey HKLM "\${UNINSTALL_KEY}" "InstallLocation"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 32
ShowInstDetails show
ShowUninstDetails show

; Embed RDownloader Logo in Installer, Uninstaller & Window Header
!define MUI_ICON "\${APP_ICON}"
!define MUI_UNICON "\${APP_ICON}"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\\\${APP_EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Lancer RDownloader maintenant"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "English"

Section "RDownloader (Natif Rust x64)" SecMain
  SectionIn RO
  SetOutPath "$INSTDIR"

  ; Core native binary + multi-resolution logo icon
  File "..\\target\\x86_64-pc-windows-msvc\\release\\\${APP_EXE}"
  File "\${APP_ICON}"
  File "rdownloader-logo.svg"

  ; Generate classic Windows Uninstaller in Program Files
  WriteUninstaller "$INSTDIR\\Uninstall.exe"

  ; Start Menu & Desktop shortcuts with RDownloader Logo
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
  WriteRegDWORD HKLM "\${UNINSTALL_KEY}" "EstimatedSize" 9800

  ; JDownloader-compatible file associations (.dlc, .ccf, .rsdf, .crawljob, .meta4, .metalink)
  WriteRegStr HKCR "RDownloader.Container" "" "Conteneur de liens RDownloader"
  WriteRegStr HKCR "RDownloader.Container\\DefaultIcon" "" "$INSTDIR\\\${APP_ICON},0"
  WriteRegStr HKCR "RDownloader.Container\\shell\\open\\command" "" '"$INSTDIR\\\${APP_EXE}" --open-container "%1"'
  WriteRegStr HKCR ".dlc" "" "RDownloader.Container"
  WriteRegStr HKCR ".ccf" "" "RDownloader.Container"
  WriteRegStr HKCR ".rsdf" "" "RDownloader.Container"
  WriteRegStr HKCR ".crawljob" "" "RDownloader.Container"
  WriteRegStr HKCR ".meta4" "" "RDownloader.Container"
  WriteRegStr HKCR ".metalink" "" "RDownloader.Container"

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
  Delete "$INSTDIR\\\${APP_ICON}"
  Delete "$INSTDIR\\rdownloader-logo.svg"
  Delete "$INSTDIR\\Uninstall.exe"
  RMDir "$INSTDIR"

  ; Clean Windows Add/Remove Programs & File Associations
  DeleteRegKey HKLM "\${UNINSTALL_KEY}"
  DeleteRegKey HKCR "RDownloader.Container"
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
 * Installs directly into C:\Program Files\RDownloader with rdownloader.ico,
 * Start Menu + Desktop shortcuts, and Apps & Features uninstall entry.
 */
export function buildWindowsPowerShellInstaller(version = RDOWNLOADER_VERSION): string {
  return `# RDownloader ${version} — Installeur Rapide & Léger Windows (Program Files + Uninstaller classique)
param(
  [switch]$Uninstall,
  [switch]$Silent
)

$ErrorActionPreference = "Stop"
$AppName = "RDownloader"
$AppVersion = "${version}"
$Publisher = "RDownloader Contributors"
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
  Remove-Item "Registry::HKEY_CLASSES_ROOT\\RDownloader.Container" -Recurse -Force -ErrorAction SilentlyContinue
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

# Copy icon & SVG logo
Copy-Item (Join-Path $SourceDir "rdownloader.ico") (Join-Path $InstallDir "rdownloader.ico") -Force
if (Test-Path (Join-Path $SourceDir "rdownloader-logo.svg")) {
  Copy-Item (Join-Path $SourceDir "rdownloader-logo.svg") (Join-Path $InstallDir "rdownloader-logo.svg") -Force
}

# Copy native binary if built locally, otherwise install lightweight launcher
$BinTarget = Join-Path $InstallDir "rdownloader.exe"
$LocalBin = Join-Path $SourceDir "rdownloader.exe"
if (Test-Path $LocalBin) {
  Copy-Item $LocalBin $BinTarget -Force
  $LaunchTarget = $BinTarget
} else {
  $LauncherCmd = Join-Path $InstallDir "RDownloader.cmd"
  Set-Content -Path $LauncherCmd -Encoding ASCII -Value "@echo off\`r\`nstart \`"\`" \`"https://t12lve.github.io/Rdownloader/app/\`"\`r\`n"
  $LaunchTarget = $LauncherCmd
}

# Install classic uninstaller inside Program Files\\RDownloader
$UninstallPs1 = Join-Path $InstallDir "Uninstall.ps1"
$UninstallCmd = Join-Path $InstallDir "Uninstall.cmd"
Copy-Item $PSCommandPath $UninstallPs1 -Force
Set-Content -Path $UninstallCmd -Encoding ASCII -Value "@echo off\`r\`npowershell.exe -NoProfile -ExecutionPolicy Bypass -File \`"%~dp0Uninstall.ps1\`" -Uninstall\`r\`n"

# Create Start Menu & Desktop shortcuts with RDownloader Logo (.ico)
New-Item -ItemType Directory -Path $StartMenuDir -Force | Out-Null
$WshShell = New-Object -ComObject WScript.Shell
$IconPath = Join-Path $InstallDir "rdownloader.ico"

$ScApp = $WshShell.CreateShortcut((Join-Path $StartMenuDir "$AppName.lnk"))
$ScApp.TargetPath = $LaunchTarget
$ScApp.WorkingDirectory = $InstallDir
$ScApp.IconLocation = "$IconPath,0"
$ScApp.Description = "RDownloader — Gestionnaire de téléchargements natif Rust"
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
Set-ItemProperty -Path $UninstRegPath -Name "EstimatedSize" -Value 9800 -Type DWord

# File associations (.dlc, .ccf, .rsdf, .crawljob, .meta4, .metalink)
New-Item -Path "Registry::HKEY_CLASSES_ROOT\\RDownloader.Container\\DefaultIcon" -Force | Out-Null
Set-ItemProperty -Path "Registry::HKEY_CLASSES_ROOT\\RDownloader.Container" -Name "(Default)" -Value "Conteneur RDownloader"
Set-ItemProperty -Path "Registry::HKEY_CLASSES_ROOT\\RDownloader.Container\\DefaultIcon" -Name "(Default)" -Value "$IconPath,0"
New-Item -Path "Registry::HKEY_CLASSES_ROOT\\RDownloader.Container\\shell\\open\\command" -Force | Out-Null
Set-ItemProperty -Path "Registry::HKEY_CLASSES_ROOT\\RDownloader.Container\\shell\\open\\command" -Name "(Default)" -Value "\`"$LaunchTarget\`" --open-container \`"%1\`""
foreach ($ext in @(".dlc", ".ccf", ".rsdf", ".crawljob", ".meta4", ".metalink")) {
  New-Item -Path "Registry::HKEY_CLASSES_ROOT\\$ext" -Force | Out-Null
  Set-ItemProperty -Path "Registry::HKEY_CLASSES_ROOT\\$ext" -Name "(Default)" -Value "RDownloader.Container"
}

Write-Host "RDownloader $AppVersion installé dans $InstallDir (désinstalleur enregistré dans Windows)." -ForegroundColor Green
if (-not $Silent) {
  Read-Host "Appuyez sur Entrée pour terminer"
}
`;
}

export function buildWindowsCmdLauncher(): string {
  return `@echo off
title RDownloader — Installation rapide (Program Files)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0RDownloader-Setup.ps1" %*
`;
}

export function buildWindowsBuildScript(version = RDOWNLOADER_VERSION): string {
  return `# Compile RDownloader en binaire Rust natif + installeur NSIS léger (< 4 Mo)
$ErrorActionPreference = "Stop"

Write-Host "[1/3] Compilation Cargo Release (x86_64-pc-windows-msvc)..." -ForegroundColor Cyan
cargo build --release --target x86_64-pc-windows-msvc

New-Item -ItemType Directory -Path "dist-installer" -Force | Out-Null

if (Get-Command makensis -ErrorAction SilentlyContinue) {
  Write-Host "[2/3] Empaquetage NSIS LZMA solide avec rdownloader.ico..." -ForegroundColor Cyan
  makensis installer\\rdownloader.nsi
  Write-Host "[3/3] Installeur prêt : dist-installer\\RDownloader-Setup-x64.exe (v${version})" -ForegroundColor Green
} else {
  Write-Host "NSIS non détecté : génération de l'installeur natif PowerShell dans dist-installer\\RDownloader-Setup-Windows..." -ForegroundColor Yellow
  $Out = "dist-installer\\RDownloader-Setup-Windows"
  New-Item -ItemType Directory -Path $Out -Force | Out-Null
  Copy-Item "target\\x86_64-pc-windows-msvc\\release\\rdownloader.exe" $Out -Force
  Copy-Item "installer\\rdownloader.ico" $Out -Force
  Copy-Item "installer\\rdownloader-logo.svg" $Out -Force
  Copy-Item "installer\\RDownloader-Setup.cmd" $Out -Force
  Copy-Item "installer\\RDownloader-Setup.ps1" $Out -Force
  Compress-Archive -Path "$Out\\*" -DestinationPath "dist-installer\\RDownloader-Setup-x64-v${version}.zip" -Force
  Write-Host "[3/3] Archive prête : dist-installer\\RDownloader-Setup-x64-v${version}.zip" -ForegroundColor Green
}
`;
}

export function buildRustWinresBuildRs(): string {
  return `// Embeds installer/rdownloader.ico directly into rdownloader.exe on Windows
fn main() {
    #[cfg(windows)]
    {
        let icon_path = if std::path::Path::new("installer/rdownloader.ico").exists() {
            "installer/rdownloader.ico"
        } else {
            "../installer/rdownloader.ico"
        };
        let mut res = winres::WindowsResource::new();
        res.set_icon(icon_path);
        res.set("ProductName", "RDownloader");
        res.set("FileDescription", "RDownloader — Gestionnaire de téléchargements natif Rust");
        res.set("LegalCopyright", "MIT OR Apache-2.0");
        let _ = res.compile();
    }
}
`;
}

export function buildGitHubActionsReleaseYml(): string {
  return `name: Build Native Installers & Releases

on:
  push:
    tags:
      - 'v*'
  workflow_dispatch:

permissions:
  contents: write

jobs:
  windows-installer:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4

      - name: Install Rust toolchain
        uses: dtolnay/rust-toolchain@stable
        with:
          targets: x86_64-pc-windows-msvc

      - name: Run Rust unit tests
        run: cargo test

      - name: Build native Rust release binary (embedded logo icon)
        run: cargo build --release --target x86_64-pc-windows-msvc

      - name: Build lightweight NSIS installer (Program Files + Uninstaller)
        shell: pwsh
        run: |
          if (-not (Get-Command makensis -ErrorAction SilentlyContinue)) {
            if (Test-Path "C:\\Program Files (x86)\\NSIS\\makensis.exe") {
              $env:PATH = "C:\\Program Files (x86)\\NSIS;$env:PATH"
            } else {
              choco install nsis -y
              $env:PATH = "C:\\Program Files (x86)\\NSIS;$env:PATH"
            }
          }
          New-Item -ItemType Directory -Path dist-installer -Force | Out-Null
          makensis installer/rdownloader.nsi

      - name: Package Windows ZIP bundle with native binary
        shell: pwsh
        run: |
          $BundleDir = "dist-installer/RDownloader-Setup-Windows"
          New-Item -ItemType Directory -Path $BundleDir -Force | Out-Null
          Copy-Item "target/x86_64-pc-windows-msvc/release/rdownloader.exe" $BundleDir -Force
          Copy-Item "installer/rdownloader.ico" $BundleDir -Force
          Copy-Item "installer/rdownloader-logo.svg" $BundleDir -Force
          Copy-Item "installer/RDownloader-Setup.cmd" $BundleDir -Force
          Copy-Item "installer/RDownloader-Setup.ps1" $BundleDir -Force
          Copy-Item "installer/rdownloader.nsi" $BundleDir -Force
          Copy-Item "installer/build-installer.ps1" $BundleDir -Force
          Copy-Item "installer/README.txt" $BundleDir -Force
          Compress-Archive -Path $BundleDir -DestinationPath "dist-installer/RDownloader-Windows-x64.zip" -Force

      - name: Upload Windows installer artifacts
        uses: actions/upload-artifact@v4
        with:
          name: rdownloader-windows-x64
          path: |
            dist-installer/RDownloader-Setup-x64.exe
            dist-installer/RDownloader-Windows-x64.zip

  linux-binary:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Install Rust toolchain
        uses: dtolnay/rust-toolchain@stable
        with:
          targets: x86_64-unknown-linux-gnu

      - name: Install Linux GUI dependencies
        run: |
          sudo apt-get update
          sudo apt-get install -y libxcb-render0-dev libxcb-shape0-dev libxcb-xfixes0-dev libxkbcommon-dev

      - name: Run Rust unit tests
        run: cargo test

      - name: Build native Linux binary
        run: cargo build --release --target x86_64-unknown-linux-gnu

      - name: Package Linux tarball
        run: |
          mkdir -p dist-installer
          tar -czf dist-installer/rdownloader-linux-x64.tar.gz -C target/x86_64-unknown-linux-gnu/release rdownloader

      - name: Upload Linux artifact
        uses: actions/upload-artifact@v4
        with:
          name: rdownloader-linux-x64
          path: dist-installer/rdownloader-linux-x64.tar.gz

  macos-binary:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v4

      - name: Install Rust toolchain
        uses: dtolnay/rust-toolchain@stable
        with:
          targets: aarch64-apple-darwin

      - name: Run Rust unit tests
        run: cargo test

      - name: Build native macOS Apple Silicon binary
        run: cargo build --release --target aarch64-apple-darwin

      - name: Package macOS tarball
        run: |
          mkdir -p dist-installer
          tar -czf dist-installer/rdownloader-macos-arm64.tar.gz -C target/aarch64-apple-darwin/release rdownloader

      - name: Upload macOS artifact
        uses: actions/upload-artifact@v4
        with:
          name: rdownloader-macos-arm64
          path: dist-installer/rdownloader-macos-arm64.tar.gz

  publish-release:
    needs: [windows-installer, linux-binary, macos-binary]
    if: startsWith(github.ref, 'refs/tags/v')
    runs-on: ubuntu-latest
    steps:
      - name: Download all built release artifacts
        uses: actions/download-artifact@v4
        with:
          path: release-assets
          merge-multiple: true

      - name: Publish or update GitHub Release with native binaries
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          TAG: \${{ github.ref_name }}
          REPO: \${{ github.repository }}
        run: |
          if ! gh release view "$TAG" -R "$REPO" >/dev/null 2>&1; then
            gh release create "$TAG" -R "$REPO" --title "RDownloader $TAG" --generate-notes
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
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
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
          npx vite build --base=/Rdownloader/app/ --outDir=pages-site/app

      - uses: actions/configure-pages@v5
        with:
          enablement: true

      - uses: actions/upload-pages-artifact@v3
        with:
          path: 'pages-site'

      - id: deployment
        uses: actions/deploy-pages@v4
`;
}

export function buildInstallerReadme(version = RDOWNLOADER_VERSION): string {
  return `RDownloader ${version} — Kit d'installation Windows rapide & léger
====================================================================

Contenu :
- RDownloader-Setup.cmd  : Lanceur double-clic (élévation UAC automatique)
- RDownloader-Setup.ps1  : Installe dans C:\\Program Files\\RDownloader, crée
                           les raccourcis Menu Démarrer & Bureau avec le logo
                           rdownloader.ico, associe .dlc/.crawljob/.meta4 et
                           enregistre le désinstalleur classique dans Windows
                           (Paramètres > Applications / Panneau de configuration).
- rdownloader.ico        : Icône multi-résolution (16 à 256 px) du logo RDownloader.
- rdownloader.nsi        : Script NSIS LZMA solide pour générer un .exe unique
                           d'environ 3,8 Mo avec makensis.
- build-installer.ps1    : Script PowerShell de compilation Cargo + NSIS en 1 commande.

Désinstallation classique :
  Paramètres Windows > Applications > RDownloader > Désinstaller
  ou directement : C:\\Program Files\\RDownloader\\Uninstall.cmd
`;
}

/**
 * Generates the standalone, zero-dependency GitHub Pages landing page HTML
 * presenting RDownloader clearly with its real interface preview, concrete features,
 * interactive LinkGrabber example, JDownloader comparison, multi-OS downloads, and FAQ.
 */
export function buildGitHubPagesHtml(version = RDOWNLOADER_VERSION): string {
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>RDownloader — Gestionnaire de téléchargements natif en Rust</title>
    <meta
      name="description"
      content="Téléchargez à plein débit sans Java ni publicité. RDownloader est un gestionnaire de téléchargements natif en Rust : collecteur intelligent, 149 hébergeurs, fusion de miroirs, conteneurs .dlc/.crawljob et serveur MCP."
    />
    <meta property="og:title" content="RDownloader — Gestionnaire de téléchargements natif en Rust" />
    <meta
      property="og:description"
      content="L'alternative rapide, libre et sans JVM à JDownloader pour Windows, Linux et macOS."
    />
    <meta property="og:url" content="https://t12lve.github.io/Rdownloader/" />
    <meta property="og:image" content="https://t12lve.github.io/Rdownloader/app-preview.png" />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="RDownloader — Gestionnaire de téléchargements natif en Rust" />
    <meta
      name="twitter:description"
      content="Téléchargements multi-segments, 149 hébergeurs, fusion de miroirs, conteneurs JDownloader et serveur MCP."
    />
    <meta name="twitter:image" content="https://t12lve.github.io/Rdownloader/app-preview.png" />
    <link rel="icon" type="image/x-icon" href="./favicon.ico" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap"
      rel="stylesheet"
    />
    <style>
      :root {
        --bg: #f8fafc;
        --surface: #ffffff;
        --surface-muted: #f1f5f9;
        --border: #e2e8f0;
        --border-strong: #cbd5e1;

        --ink: #0f172a;
        --ink-muted: #475569;
        --ink-subtle: #64748b;

        --accent: #ea580c;
        --accent-btn: #c2410c;
        --accent-btn-hover: #9a3412;
        --accent-tint: #fff7ed;
        --accent-border: #fed7aa;

        --success: #15803d;
        --success-tint: #f0fdf4;
        --danger: #b91c1c;

        --code-bg: #0b0e14;
        --code-surface: #131822;
        --code-border: #1e2636;
        --code-ink: #e2e8f0;
        --code-muted: #94a3b8;

        --font-display: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
        --font-sans: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
        --font-mono: 'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace;

        --radius-sm: 6px;
        --radius-md: 10px;
        --radius-lg: 14px;
        --shadow-frame: 0 24px 60px -18px rgba(15, 23, 42, 0.28), 0 4px 16px -4px rgba(15, 23, 42, 0.12);
        --shadow-card: 0 1px 2px rgba(15, 23, 42, 0.05);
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
        line-height: 1.6;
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
        outline: 2px solid var(--accent);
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
        background: var(--ink);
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
        background: rgba(248, 250, 252, 0.9);
        backdrop-filter: blur(10px);
        border-bottom: 1px solid var(--border);
      }

      .header-inner {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
        min-height: 64px;
      }

      .brand-link {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        text-decoration: none;
        font-family: var(--font-display);
        font-size: 17px;
        font-weight: 800;
        letter-spacing: -0.025em;
        color: var(--ink);
        white-space: nowrap;
      }

      .brand-link img {
        width: 26px;
        height: 26px;
        display: block;
      }

      .nav-links {
        display: flex;
        align-items: center;
        gap: 24px;
      }

      .nav-links a {
        text-decoration: none;
        font-size: 14px;
        font-weight: 500;
        color: var(--ink-muted);
        transition: color 140ms ease;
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
        padding: 12px 20px;
        border-radius: var(--radius-md);
        border: 1px solid transparent;
        cursor: pointer;
        white-space: nowrap;
        transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease, transform 140ms ease;
      }

      .btn-sm {
        font-size: 13.5px;
        padding: 8px 14px;
        border-radius: var(--radius-sm);
      }

      .btn-primary {
        background: var(--accent-btn);
        color: #ffffff;
      }

      .btn-primary:hover {
        background: var(--accent-btn-hover);
        transform: translateY(-1px);
      }

      .btn-secondary {
        background: var(--surface);
        color: var(--ink);
        border-color: var(--border-strong);
      }

      .btn-secondary:hover {
        background: var(--surface-muted);
        border-color: var(--ink-subtle);
      }

      /* ─── HERO ─── */
      .hero {
        padding-block: 64px 56px;
      }

      .hero-copy {
        max-width: 780px;
        margin-inline: auto;
        text-align: center;
      }

      .hero-title {
        margin: 0;
        font-family: var(--font-display);
        font-size: clamp(2.15rem, 4.6vw, 3.35rem);
        font-weight: 800;
        line-height: 1.09;
        letter-spacing: -0.035em;
        color: var(--ink);
        text-wrap: balance;
      }

      .hero-lead {
        margin: 20px auto 0;
        max-width: 660px;
        font-size: clamp(1rem, 1.5vw, 1.125rem);
        line-height: 1.62;
        color: var(--ink-muted);
        text-wrap: pretty;
      }

      .hero-cta-row {
        margin-top: 28px;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 12px;
      }

      .hero-meta {
        margin: 16px 0 0;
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
        color: var(--ink-muted);
        text-decoration: underline;
        text-underline-offset: 3px;
      }

      .hero-meta a:hover {
        color: var(--ink);
      }

      .app-showcase {
        margin: 44px auto 0;
        max-width: 1080px;
      }

      .app-frame {
        border-radius: var(--radius-lg);
        background: var(--code-bg);
        border: 1px solid #1f2937;
        box-shadow: var(--shadow-frame);
        overflow: hidden;
      }

      .app-frame-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 16px;
        background: #111622;
        border-bottom: 1px solid #1e2636;
        font-family: var(--font-mono);
        font-size: 12px;
        color: var(--code-muted);
      }

      .app-frame-title {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
      }

      .app-frame-dots {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }

      .app-frame-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: #2b3548;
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
        padding: 26px 24px;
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
        font-family: var(--font-display);
        font-size: 22px;
        font-weight: 800;
        letter-spacing: -0.025em;
        color: var(--ink);
      }

      .metric-desc {
        margin: 6px 0 0;
        font-size: 13.5px;
        line-height: 1.45;
        color: var(--ink-muted);
      }

      /* ─── SECTION HEADERS ─── */
      .section {
        padding-block: 76px;
      }

      .section-alt {
        background: var(--surface);
        border-block: 1px solid var(--border);
      }

      .section-head {
        max-width: 680px;
        margin-bottom: 40px;
      }

      .section-kicker {
        margin: 0 0 8px;
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--accent-btn);
      }

      .section-title {
        margin: 0;
        font-family: var(--font-display);
        font-size: clamp(1.6rem, 3vw, 2.2rem);
        font-weight: 800;
        line-height: 1.16;
        letter-spacing: -0.03em;
        color: var(--ink);
        text-wrap: balance;
      }

      .section-lead {
        margin: 12px 0 0;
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
        padding: 28px 28px 28px 0;
        border-bottom: 1px solid var(--border);
      }

      .feature-item:nth-child(even) {
        padding-left: 32px;
        padding-right: 0;
        border-left: 1px solid var(--border);
      }

      .feature-num {
        display: inline-block;
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 600;
        color: var(--accent-btn);
        margin-bottom: 8px;
      }

      .feature-title {
        margin: 0;
        font-family: var(--font-display);
        font-size: 18px;
        font-weight: 700;
        letter-spacing: -0.015em;
        color: var(--ink);
      }

      .feature-copy {
        margin: 8px 0 0;
        font-size: 14.5px;
        line-height: 1.6;
        color: var(--ink-muted);
      }

      .feature-copy code {
        font-family: var(--font-mono);
        font-size: 12.5px;
        background: var(--surface-muted);
        padding: 1px 5px;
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
        margin-bottom: 18px;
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
        padding: 8px 14px;
        border-radius: var(--radius-sm);
        border: 1px solid var(--border-strong);
        background: var(--surface);
        color: var(--ink-muted);
        cursor: pointer;
        transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
      }

      .scenario-btn:hover {
        color: var(--ink);
        border-color: var(--ink-subtle);
      }

      .scenario-btn[aria-pressed='true'] {
        background: var(--ink);
        border-color: var(--ink);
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

      .pipeline-card-dark {
        background: var(--code-bg);
        border-color: var(--code-border);
        color: var(--code-ink);
      }

      .pipeline-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 16px;
        border-bottom: 1px solid var(--border);
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 600;
        color: var(--ink-muted);
      }

      .pipeline-card-dark .pipeline-head {
        border-bottom-color: var(--code-border);
        color: var(--code-muted);
        background: var(--code-surface);
      }

      .raw-pre {
        margin: 0;
        padding: 18px 16px;
        font-family: var(--font-mono);
        font-size: 12.5px;
        line-height: 1.7;
        color: var(--code-ink);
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
        background: var(--surface);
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
        font-family: var(--font-display);
        font-size: 16px;
        font-weight: 700;
        color: var(--ink);
      }

      .parsed-route {
        font-family: var(--font-mono);
        font-size: 12px;
        color: var(--accent-btn);
        background: var(--accent-tint);
        border: 1px solid var(--accent-border);
        padding: 2px 8px;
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
        padding-top: 10px;
        border-top: 1px solid var(--border);
        display: flex;
        flex-wrap: wrap;
        gap: 8px 16px;
        font-family: var(--font-mono);
        font-size: 12px;
        color: var(--success);
      }

      /* ─── COMPARISON TABLE (Responsive @container pattern) ─── */
      .table-wrap {
        container-type: inline-size;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius-md);
        overflow-x: auto;
        box-shadow: var(--shadow-card);
      }

      .compare-table {
        width: 100%;
        border-collapse: collapse;
        text-align: left;
        font-size: 14.5px;
      }

      .compare-table th,
      .compare-table td {
        padding: 15px 18px;
        border-bottom: 1px solid var(--border);
        vertical-align: top;
      }

      .compare-table tbody tr:last-child th,
      .compare-table tbody tr:last-child td {
        border-bottom: 0;
      }

      .compare-table thead th {
        font-family: var(--font-display);
        font-size: 13.5px;
        font-weight: 700;
        background: var(--surface-muted);
        color: var(--ink);
      }

      .compare-table thead th.col-rd {
        color: var(--accent-btn);
      }

      .compare-table tbody th {
        font-weight: 600;
        color: var(--ink);
        width: 26%;
      }

      .compare-table td.cell-rd {
        font-weight: 500;
        color: var(--ink);
        background: rgba(255, 247, 237, 0.45);
      }

      .compare-table td.cell-jd {
        color: var(--ink-muted);
      }

      @container (width < 640px) {
        .compare-table thead {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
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
          border-bottom: 0;
          font-family: var(--font-display);
          font-size: 15px;
        }

        .compare-table td {
          padding: 6px 0;
          border-bottom: 0;
          background: transparent;
        }

        .compare-table td.cell-rd {
          background: transparent;
        }

        .compare-table td::before {
          content: attr(data-label) ' : ';
          font-family: var(--font-mono);
          font-size: 12px;
          font-weight: 600;
          color: var(--ink-subtle);
        }

        .compare-table td.cell-rd::before {
          color: var(--accent-btn);
        }
      }

      /* ─── MULTI-PLATFORM DOWNLOAD TABS ─── */
      .download-card {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        box-shadow: var(--shadow-card);
        overflow: hidden;
      }

      .tablist {
        display: flex;
        flex-wrap: wrap;
        border-bottom: 1px solid var(--border);
        background: var(--bg);
        padding-inline: 12px;
      }

      .tab-btn {
        appearance: none;
        background: transparent;
        border: 0;
        border-block-end: 2px solid transparent;
        margin-bottom: -1px;
        padding: 15px 18px;
        font-family: var(--font-display);
        font-size: 14.5px;
        font-weight: 600;
        color: var(--ink-muted);
        cursor: pointer;
        transition: color 140ms ease, border-color 140ms ease;
      }

      .tab-btn:hover {
        color: var(--ink);
      }

      .tab-btn[aria-selected='true'] {
        color: var(--ink);
        font-weight: 700;
        border-block-end-color: var(--accent);
      }

      .tab-panel {
        padding: 0;
      }

      .tab-panel-inner {
        padding: 28px;
        display: grid;
        grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
        gap: 28px;
        align-items: start;
      }

      .dl-heading {
        margin: 0;
        font-family: var(--font-display);
        font-size: 20px;
        font-weight: 700;
        letter-spacing: -0.02em;
      }

      .dl-copy {
        margin: 8px 0 0;
        font-size: 14.5px;
        color: var(--ink-muted);
      }

      .dl-list {
        margin: 16px 0 0;
        padding-left: 18px;
        font-size: 14px;
        color: var(--ink-muted);
      }

      .dl-list li + li {
        margin-top: 6px;
      }

      .dl-actions {
        margin-top: 22px;
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }

      .cmd-box {
        background: var(--code-bg);
        border: 1px solid var(--code-border);
        border-radius: var(--radius-md);
        padding: 16px;
        color: var(--code-ink);
      }

      .cmd-box-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 10px;
      }

      .cmd-box-label {
        font-family: var(--font-mono);
        font-size: 11.5px;
        color: var(--code-muted);
      }

      .copy-btn {
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 600;
        background: #1e293b;
        color: #f8fafc;
        border: 1px solid #334155;
        border-radius: 5px;
        padding: 5px 10px;
        cursor: pointer;
      }

      .copy-btn:hover {
        background: #334155;
      }

      .cmd-box pre {
        margin: 0;
        font-family: var(--font-mono);
        font-size: 12.5px;
        line-height: 1.6;
        overflow-x: auto;
        white-space: pre-wrap;
        word-break: break-word;
      }

      /* ─── FAQ NATIVE ACCORDION ─── */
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
        font-family: var(--font-display);
        font-size: 16.5px;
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
        font-size: 20px;
        font-weight: 500;
        color: var(--ink-subtle);
        flex-shrink: 0;
      }

      .faq-item[open] summary::after {
        content: '−';
        color: var(--accent-btn);
      }

      .faq-answer {
        margin: 0 0 20px;
        font-size: 15px;
        line-height: 1.65;
        color: var(--ink-muted);
      }

      .faq-answer code {
        font-family: var(--font-mono);
        font-size: 13px;
        background: var(--surface-muted);
        padding: 1px 5px;
        border-radius: 4px;
        color: var(--ink);
      }

      /* ─── FOOTER ─── */
      .site-footer {
        border-top: 1px solid var(--border);
        background: var(--surface);
        padding-block: 28px;
      }

      .footer-inner {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        font-size: 13.5px;
        color: var(--ink-muted);
      }

      .footer-links {
        display: flex;
        flex-wrap: wrap;
        gap: 18px;
      }

      .footer-links a {
        text-decoration: none;
        color: var(--ink-muted);
      }

      .footer-links a:hover {
        color: var(--ink);
        text-decoration: underline;
        text-underline-offset: 3px;
      }

      /* ─── RESPONSIVE ─── */
      @media (max-width: 900px) {
        .metrics-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .metric-item:nth-child(odd) {
          padding-left: 0;
        }

        .metric-item:nth-child(even) {
          padding-right: 0;
          border-right: 0;
        }

        .metric-item:nth-child(1),
        .metric-item:nth-child(2) {
          border-bottom: 1px solid var(--border);
        }

        .pipeline-grid,
        .tab-panel-inner {
          grid-template-columns: 1fr;
        }
      }

      @media (max-width: 720px) {
        .nav-links {
          display: none;
        }

        .hero {
          padding-block: 44px 40px;
        }

        .section {
          padding-block: 54px;
        }

        .features-grid {
          grid-template-columns: 1fr;
        }

        .feature-item,
        .feature-item:nth-child(even) {
          padding: 22px 0;
          border-left: 0;
        }

        .metrics-grid {
          grid-template-columns: 1fr;
        }

        .metric-item,
        .metric-item:nth-child(odd),
        .metric-item:nth-child(even) {
          border-right: 0;
          border-bottom: 1px solid var(--border);
          padding: 20px 0;
        }

        .metric-item:last-child {
          border-bottom: 0;
        }

        .tab-panel-inner {
          padding: 20px;
        }
      }

      @media (max-width: 480px) {
        .container {
          width: calc(100% - 28px);
        }

        .header-inner {
          gap: 10px;
        }

        .brand-link {
          font-size: 15.5px;
          gap: 7px;
        }

        .brand-link img {
          width: 22px;
          height: 22px;
        }

        .nav-actions {
          gap: 6px;
        }

        .btn-sm {
          font-size: 12.5px;
          padding: 7px 11px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        html {
          scroll-behavior: auto;
        }

        .btn {
          transition: none;
        }

        .btn-primary:hover {
          transform: none;
        }
      }
    </style>
  </head>
  <body>
    <a class="skip-link" href="#contenu">Aller au contenu</a>

    <header class="site-header">
      <div class="container header-inner">
        <a class="brand-link" href="#">
          <img src="./rdownloader-logo.svg" alt="" width="26" height="26" />
          <span>RDownloader</span>
        </a>

        <nav class="nav-links" aria-label="Navigation principale">
          <a href="#fonctionnalites">Fonctionnalités</a>
          <a href="#exemple">Collecteur</a>
          <a href="#comparatif">vs JDownloader</a>
          <a href="#telecharger">Télécharger</a>
          <a href="https://github.com/t12lve/Rdownloader">GitHub</a>
        </nav>

        <div class="nav-actions">
          <a class="btn btn-secondary btn-sm" href="./app/">Démo Web</a>
          <a class="btn btn-primary btn-sm" href="#telecharger">Installer</a>
        </div>
      </div>
    </header>

    <main id="contenu">
      <!-- HERO -->
      <section class="hero" aria-labelledby="hero-title">
        <div class="container">
          <div class="hero-copy">
            <h1 id="hero-title" class="hero-title">
              Téléchargez à plein débit. Sans Java, sans pub, sans lourdeur.
            </h1>
            <p class="hero-lead">
              RDownloader est un gestionnaire de téléchargements natif écrit en Rust pour Windows, Linux et macOS.
              Collez vos liens en vrac ou ouvrez un fichier <code>.dlc</code> : il nettoie les traqueurs, fusionne les
              miroirs de secours, télécharge en parallèle sur plusieurs segments et extrait vos archives tout seul.
            </p>
            <div class="hero-cta-row">
              <a
                class="btn btn-primary"
                href="./RDownloader-Setup-Windows.zip"
                download="RDownloader-Setup-Windows.zip"
              >
                Télécharger pour Windows (x64)
              </a>
              <a class="btn btn-secondary" href="./app/">
                Tester la démo interactive →
              </a>
            </div>
            <p class="hero-meta">
              <span>v${version}</span>
              <span>·</span>
              <span>Gratuit &amp; Open Source (MIT / Apache-2.0)</span>
              <span>·</span>
              <a href="#telecharger">Linux &amp; macOS</a>
              <span>·</span>
              <a href="https://github.com/t12lve/Rdownloader/releases/latest">Notes de version</a>
            </p>
          </div>

          <figure class="app-showcase">
            <div class="app-frame">
              <div class="app-frame-bar" aria-hidden="true">
                <span class="app-frame-dots">
                  <span class="app-frame-dot"></span>
                  <span class="app-frame-dot"></span>
                  <span class="app-frame-dot"></span>
                </span>
                <span class="app-frame-title">rdownloader — Téléchargements actifs · 149 hébergeurs</span>
                <span>v${version}</span>
              </div>
              <picture>
                <source srcset="./app-preview.webp" type="image/webp" />
                <img
                  src="./app-preview.png"
                  alt="Capture réelle de l'interface RDownloader téléchargeant Ubuntu 26.04 ISO sur 8 segments et Blender 4.4 Assets sur 1Fichier à 42,7 Mo/s avec vérification SHA-256 et extraction automatique."
                  width="1440"
                  height="860"
                  fetchpriority="high"
                  decoding="async"
                />
              </picture>
            </div>
            <figcaption class="app-caption">
              Interface réelle de RDownloader : téléchargements multi-segments en parallèle, miroirs de secours,
              détection presse-papiers et règles Packagizer actives.
            </figcaption>
          </figure>
        </div>
      </section>

      <!-- KEY NUMBERS -->
      <section class="metrics-section" aria-label="Repères techniques">
        <div class="container">
          <div class="metrics-grid">
            <div class="metric-item">
              <p class="metric-value">0 Mo de JVM</p>
              <p class="metric-desc">Binaire Rust natif. Démarre instantanément sans Java, sans pub et sans installeur sponsorisé.</p>
            </div>
            <div class="metric-item">
              <p class="metric-value">149 hébergeurs</p>
              <p class="metric-desc">1Fichier, Gofile, MEGA, Pixeldrain, Real-Debrid, Hugging Face, GitHub Releases et import de domaines.</p>
            </div>
            <div class="metric-item">
              <p class="metric-value">Multi-segments</p>
              <p class="metric-desc">Connexions HTTP Range parallèles par fichier, contrôle de bande passante et bascule auto sur miroir.</p>
            </div>
            <div class="metric-item">
              <p class="metric-value">20 langues &amp; MCP</p>
              <p class="metric-desc">Interface traduite (dont RTL complet) et serveur MCP intégré pour piloter la file depuis un assistant IA.</p>
            </div>
          </div>
        </div>
      </section>

      <!-- WHAT IT ACTUALLY DOES -->
      <section id="fonctionnalites" class="section" aria-labelledby="features-heading">
        <div class="container">
          <div class="section-head">
            <p class="section-kicker">Ce que fait le logiciel</p>
            <h2 id="features-heading" class="section-title">
              Conçu pour récupérer des fichiers vite, proprement et sans surveillance.
            </h2>
            <p class="section-lead">
              Tout ce qui fait la force d'un gestionnaire de téléchargements avancé, débarrassé de la lourdeur Java et
              des fenêtres parasites.
            </p>
          </div>

          <div class="features-grid">
            <article class="feature-item">
              <span class="feature-num">01</span>
              <h3 class="feature-title">Collecteur de liens intelligent</h3>
              <p class="feature-copy">
                Copiez un message entier de forum ou une page HTML : RDownloader extrait les URLs valides, supprime les
                paramètres de pistage (<code>utm_*</code>, <code>fbclid</code>, <code>gclid</code>), retire les doublons
                et rassemble les archives découpées (<code>.part1.rar</code>, <code>.7z.001</code>) en un seul paquet.
              </p>
            </article>

            <article class="feature-item">
              <span class="feature-num">02</span>
              <h3 class="feature-title">Fusion automatique des miroirs</h3>
              <p class="feature-copy">
                Le même fichier est proposé sur 1Fichier et sur Gofile ? RDownloader les fusionne sur une seule ligne. Si
                un hébergeur coupe la connexion ou atteint son quota, le téléchargement bascule tout seul sur le miroir
                de secours.
              </p>
            </article>

            <article class="feature-item">
              <span class="feature-num">03</span>
              <h3 class="feature-title">Moteur HTTP Range, SHA-256 &amp; anti-veille</h3>
              <p class="feature-copy">
                Chaque transfert est découpé en segments parallèles calibrés sur votre disque et votre connexion grâce au
                benchmark intégré (profils <em>Discret</em>, <em>Moyen</em> ou <em>Max</em>). L'anti-veille natif
                empêche Windows, Linux ou macOS de couper un gros transfert nocturne.
              </p>
            </article>

            <article class="feature-item">
              <span class="feature-num">04</span>
              <h3 class="feature-title">Règles Packagizer &amp; extraction automatique</h3>
              <p class="feature-copy">
                Automatisez votre rangement : envoyez les images <code>.iso</code> dans un dossier système, donnez la
                priorité haute aux releases GitHub, ignorez les fichiers <code>.nfo</code> inutiles et déclenchez
                l'extraction des archives dès la fin du téléchargement.
              </p>
            </article>

            <article class="feature-item">
              <span class="feature-num">05</span>
              <h3 class="feature-title">Compatibilité conteneurs JDownloader</h3>
              <p class="feature-copy">
                Importez et exportez vos listes <code>.dlc</code>, <code>.crawljob</code>, <code>.meta4</code>,
                <code>.metalink</code>, <code>.ccf</code>, <code>.rsdf</code> et <code>.jdc</code>. Sous Windows,
                l'installeur associe ces extensions automatiquement pour un double-clic direct.
              </p>
            </article>

            <article class="feature-item">
              <span class="feature-num">06</span>
              <h3 class="feature-title">Serveur MCP &amp; statistiques de volume</h3>
              <p class="feature-copy">
                Lancez <code>rdownloader --mcp</code> pour exposer 7 outils JSON-RPC en <code>stdio</code> à Claude
                Desktop, Cursor ou VS Code (ajout de liens, pause, limite de débit, test de règles). Suivez aussi vos
                volumes téléchargés mois par mois avec export PNG.
              </p>
            </article>
          </div>
        </div>
      </section>

      <!-- INTERACTIVE BEFORE / AFTER LINKGRABBER -->
      <section id="exemple" class="section section-alt" aria-labelledby="demo-heading">
        <div class="container">
          <div class="section-head">
            <p class="section-kicker">En pratique</p>
            <h2 id="demo-heading" class="section-title">
              Collez du texte en vrac. Obtenez un paquet propre et prêt à partir.
            </h2>
            <p class="section-lead">
              Exemple réel du traitement effectué par le collecteur avant même le démarrage du premier octet.
            </p>
          </div>

          <div class="demo-toolbar">
            <div class="scenario-group" role="group" aria-label="Choisir un exemple de liens">
              <button type="button" class="scenario-btn" data-scenario="archive" aria-pressed="true">
                Archive multi-miroirs (.rar)
              </button>
              <button type="button" class="scenario-btn" data-scenario="iso" aria-pressed="false">
                Image ISO + SHA-256
              </button>
            </div>
            <a class="btn btn-secondary btn-sm" href="./app/">Essayer avec vos propres liens →</a>
          </div>

          <div class="pipeline-grid">
            <div class="pipeline-card pipeline-card-dark">
              <div class="pipeline-head">
                <span>ENTRÉE PRESSE-PAPIERS (BRUTE)</span>
                <span id="demo-in-count">6 lignes copiées</span>
              </div>
              <pre id="demo-raw" class="raw-pre">https://1fichier.com/?b44p1&amp;utm_source=forum&amp;fbclid=99a#top
https://gofile.io/d/b44p1/Blender_4.4_Studio_Assets.part1.rar
https://1fichier.com/?b44p1&amp;utm_source=forum
https://1fichier.com/?b44p2&amp;utm_medium=share
https://gofile.io/d/b44p2/Blender_4.4_Studio_Assets.part2.rar
https://rapidgator.net/file/pub91/LISEZMOI_SPAM.nfo</pre>
            </div>

            <div class="pipeline-card">
              <div class="pipeline-head">
                <span>PAQUET GÉNÉRÉ PAR RDOWNLOADER</span>
                <span id="demo-out-badge">Extraction auto · 6 segments</span>
              </div>
              <div class="parsed-body">
                <div class="parsed-pkg-head">
                  <h3 id="demo-pkg-name" class="parsed-pkg-name">Blender 4.4 Studio Assets</h3>
                  <span id="demo-route" class="parsed-route">Dossier : Archives multi-parties/</span>
                </div>
                <ul id="demo-files" class="parsed-files">
                  <li class="parsed-file">
                    <span class="parsed-file-name">Blender_4.4_Studio_Assets.part1.rar</span>
                    <span class="parsed-file-meta">1Fichier + Gofile (2 miroirs) · 610 Mo</span>
                  </li>
                  <li class="parsed-file">
                    <span class="parsed-file-name">Blender_4.4_Studio_Assets.part2.rar</span>
                    <span class="parsed-file-meta">1Fichier + Gofile (2 miroirs) · 610 Mo</span>
                  </li>
                </ul>
                <p id="demo-summary" class="parsed-summary">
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
      <section id="comparatif" class="section" aria-labelledby="compare-heading">
        <div class="container">
          <div class="section-head">
            <p class="section-kicker">Comparatif concret</p>
            <h2 id="compare-heading" class="section-title">
              Pourquoi passer de JDownloader 2 à RDownloader ?
            </h2>
            <p class="section-lead">
              Même confort sur les gros paquets et les miroirs, sans les compromis techniques d'une application Java de
              2009.
            </p>
          </div>

          <div class="table-wrap" tabindex="0" role="region" aria-labelledby="compare-heading">
            <table class="compare-table">
              <caption class="sr-only">
                Comparaison technique entre RDownloader et JDownloader 2
              </caption>
              <thead>
                <tr>
                  <th scope="col">Critère</th>
                  <th scope="col" class="col-rd">RDownloader (Rust natif)</th>
                  <th scope="col">JDownloader 2 (Java)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Runtime &amp; démarrage</th>
                  <td class="cell-rd" data-label="RDownloader">Binaire natif Rust, ouverture instantanée</td>
                  <td class="cell-jd" data-label="JDownloader 2">Machine virtuelle Java (JVM) obligatoire</td>
                </tr>
                <tr>
                  <th scope="row">Mémoire vive</th>
                  <td class="cell-rd" data-label="RDownloader">Empreinte légère, pensé pour tourner en fond sans ralentir le PC</td>
                  <td class="cell-jd" data-label="JDownloader 2">Plusieurs centaines de Mo de RAM occupés par la JVM</td>
                </tr>
                <tr>
                  <th scope="row">Installeur &amp; transparence</th>
                  <td class="cell-rd" data-label="RDownloader">100 % open source (MIT / Apache-2.0), zéro adware, zéro télémétrie</td>
                  <td class="cell-jd" data-label="JDownloader 2">Installeur principal livré avec offres tierces (sauf build sans pub)</td>
                </tr>
                <tr>
                  <th scope="row">Conteneurs &amp; migration</th>
                  <td class="cell-rd" data-label="RDownloader">.dlc, .crawljob, .meta4, .metalink, .ccf, .rsdf, .jdc</td>
                  <td class="cell-jd" data-label="JDownloader 2">.dlc, .crawljob, .ccf, .rsdf</td>
                </tr>
                <tr>
                  <th scope="row">Automatisation IA (MCP)</th>
                  <td class="cell-rd" data-label="RDownloader">Serveur MCP stdio intégré (7 outils JSON-RPC 2.0)</td>
                  <td class="cell-jd" data-label="JDownloader 2">Absent nativement</td>
                </tr>
                <tr>
                  <th scope="row">Désinstallation Windows</th>
                  <td class="cell-rd" data-label="RDownloader">Entrée native Paramètres &gt; Applications + nettoyage complet du registre</td>
                  <td class="cell-jd" data-label="JDownloader 2">Désinstalleur Java dédié</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- MULTI-PLATFORM DOWNLOAD TABS -->
      <section id="telecharger" class="section section-alt" aria-labelledby="download-heading">
        <div class="container">
          <div class="section-head">
            <p class="section-kicker">Installation</p>
            <h2 id="download-heading" class="section-title">
              Installez RDownloader en moins d'une minute.
            </h2>
            <p class="section-lead">
              Choisissez votre système ou testez directement l'interface complète dans votre navigateur avant
              d'installer.
            </p>
          </div>

          <div class="download-card">
            <div class="tablist" role="tablist" aria-label="Système d'exploitation">
              <button
                id="tab-windows"
                class="tab-btn"
                type="button"
                role="tab"
                aria-selected="true"
                aria-controls="panel-windows"
                tabindex="0"
              >
                Windows (x64)
              </button>
              <button
                id="tab-linux"
                class="tab-btn"
                type="button"
                role="tab"
                aria-selected="false"
                aria-controls="panel-linux"
                tabindex="-1"
              >
                Linux (x64)
              </button>
              <button
                id="tab-macos"
                class="tab-btn"
                type="button"
                role="tab"
                aria-selected="false"
                aria-controls="panel-macos"
                tabindex="-1"
              >
                macOS (Apple Silicon)
              </button>
            </div>

            <div id="panel-windows" class="tab-panel" role="tabpanel" aria-labelledby="tab-windows">
              <div class="tab-panel-inner">
                <div>
                  <h3 class="dl-heading">Installeur Windows x64 — v${version}</h3>
                  <p class="dl-copy">
                    Installation propre dans <code>C:\\Program Files\\RDownloader</code> avec raccourcis Menu Démarrer et
                    Bureau, icône native multi-résolution et désinstalleur Windows standard.
                  </p>
                  <ul class="dl-list">
                    <li>Associe automatiquement <code>.dlc</code>, <code>.crawljob</code>, <code>.meta4</code>, <code>.ccf</code> et <code>.rsdf</code></li>
                    <li>Anti-veille natif via Win32 <code>SetThreadExecutionState</code></li>
                    <li>Désinstallation propre depuis <em>Paramètres &gt; Applications</em></li>
                  </ul>
                  <div class="dl-actions">
                    <a
                      class="btn btn-primary"
                      href="./RDownloader-Setup-Windows.zip"
                      download="RDownloader-Setup-Windows.zip"
                    >
                      Télécharger le kit Windows (.zip)
                    </a>
                    <a class="btn btn-secondary" href="https://github.com/t12lve/Rdownloader/releases/latest">
                      Installeur .exe sur Releases
                    </a>
                  </div>
                </div>

                <div class="cmd-box">
                  <div class="cmd-box-head">
                    <span class="cmd-box-label">PowerShell (installation rapide)</span>
                    <button type="button" class="copy-btn" data-copy-target="cmd-win">Copier</button>
                  </div>
                  <pre id="cmd-win">powershell -ExecutionPolicy Bypass -File .\\RDownloader-Setup.ps1</pre>
                </div>
              </div>
            </div>

            <div
              id="panel-linux"
              class="tab-panel"
              role="tabpanel"
              aria-labelledby="tab-linux"
              hidden="until-found"
            >
              <div class="tab-panel-inner">
                <div>
                  <h3 class="dl-heading">Binaire natif Linux x86_64 — v${version}</h3>
                  <p class="dl-copy">
                    Archive statique légère compilée avec Cargo Release. Gère l'anti-veille via
                    <code>systemd-inhibit</code> et les associations MIME <code>.desktop</code>.
                  </p>
                  <ul class="dl-list">
                    <li>Zéro dépendance JVM — binaire autonome</li>
                    <li>Mode serveur MCP natif : <code>./rdownloader --mcp</code></li>
                    <li>Compilable localement depuis <code>native/</code> avec Rust stable</li>
                  </ul>
                  <div class="dl-actions">
                    <a class="btn btn-primary" href="https://github.com/t12lve/Rdownloader/releases/latest">
                      Télécharger sur GitHub Releases
                    </a>
                    <a class="btn btn-secondary" href="./app/">Ouvrir la démo Web</a>
                  </div>
                </div>

                <div class="cmd-box">
                  <div class="cmd-box-head">
                    <span class="cmd-box-label">Compilation depuis les sources (Cargo)</span>
                    <button type="button" class="copy-btn" data-copy-target="cmd-linux">Copier</button>
                  </div>
                  <pre id="cmd-linux">git clone https://github.com/t12lve/Rdownloader.git
cd Rdownloader &amp;&amp; cargo build --release</pre>
                </div>
              </div>
            </div>

            <div
              id="panel-macos"
              class="tab-panel"
              role="tabpanel"
              aria-labelledby="tab-macos"
              hidden="until-found"
            >
              <div class="tab-panel-inner">
                <div>
                  <h3 class="dl-heading">Binaire natif macOS Apple Silicon (arm64) — v${version}</h3>
                  <p class="dl-copy">
                    Compilé nativement pour puces Apple Silicon (M1/M2/M3/M4), avec anti-veille intégré via
                    <code>caffeinate</code> et prise en charge UTI pour vos conteneurs.
                  </p>
                  <ul class="dl-list">
                    <li>Démarrage instantané, aucune émulation Rosetta ni JVM</li>
                    <li>Compatible Claude Desktop &amp; Cursor via <code>rdownloader --mcp</code></li>
                    <li>Code source ouvert vérifiable sur GitHub</li>
                  </ul>
                  <div class="dl-actions">
                    <a class="btn btn-primary" href="https://github.com/t12lve/Rdownloader/releases/latest">
                      Télécharger sur GitHub Releases
                    </a>
                    <a class="btn btn-secondary" href="./app/">Ouvrir la démo Web</a>
                  </div>
                </div>

                <div class="cmd-box">
                  <div class="cmd-box-head">
                    <span class="cmd-box-label">Compilation native Apple Silicon</span>
                    <button type="button" class="copy-btn" data-copy-target="cmd-mac">Copier</button>
                  </div>
                  <pre id="cmd-mac">git clone https://github.com/t12lve/Rdownloader.git
cd Rdownloader &amp;&amp; cargo build --release --target aarch64-apple-darwin</pre>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- FAQ -->
      <section id="faq" class="section" aria-labelledby="faq-heading">
        <div class="container">
          <div class="section-head">
            <p class="section-kicker">Questions fréquentes</p>
            <h2 id="faq-heading" class="section-title">Avant de l'installer</h2>
          </div>

          <div class="faq-list">
            <details class="faq-item" name="faq" open>
              <summary>Est-ce vraiment gratuit et sans logiciel publicitaire ?</summary>
              <p class="faq-answer">
                Oui. RDownloader est publié sous double licence libre MIT / Apache-2.0. Le code Rust, l'interface Web et
                les scripts d'installation sont publics sur GitHub : aucun programme sponsorisé, aucune bannière et
                aucune télémétrie.
              </p>
            </details>

            <details class="faq-item" name="faq">
              <summary>Puis-je importer mes fichiers .dlc ou .crawljob venant de JDownloader ?</summary>
              <p class="faq-answer">
                Oui. RDownloader lit et exporte directement les formats <code>.dlc</code>, <code>.crawljob</code>,
                <code>.meta4</code>, <code>.metalink</code>, <code>.ccf</code>, <code>.rsdf</code> et <code>.jdc</code>.
                Sous Windows, l'installeur enregistre aussi les associations de fichiers pour les ouvrir d'un double-clic.
              </p>
            </details>

            <details class="faq-item" name="faq">
              <summary>À quoi sert le serveur MCP intégré ?</summary>
              <p class="faq-answer">
                En lançant <code>rdownloader --mcp</code>, le logiciel parle en JSON-RPC 2.0 sur <code>stdio</code> avec
                Claude Desktop, Cursor ou VS Code. Votre assistant peut analyser une liste de liens, créer des paquets,
                mettre en pause la file ou ajuster la limite de bande passante à votre place.
              </p>
            </details>

            <details class="faq-item" name="faq">
              <summary>La désinstallation sous Windows laisse-t-elle des traces ?</summary>
              <p class="faq-answer">
                Non. L'installeur crée une entrée standard dans <em>Paramètres &gt; Applications</em>. La désinstallation
                supprime <code>C:\\Program Files\\RDownloader</code>, les raccourcis et toutes les clés de registre créées
                pour les extensions de conteneurs.
              </p>
            </details>
          </div>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="container footer-inner">
        <span>RDownloader v${version} · Open source (MIT / Apache-2.0)</span>
        <nav class="footer-links" aria-label="Liens utiles">
          <a href="./app/">Démo Web</a>
          <a href="https://github.com/t12lve/Rdownloader">Code source</a>
          <a href="https://github.com/t12lve/Rdownloader/releases/latest">Releases</a>
          <a href="https://github.com/t12lve/Rdownloader/issues">Signaler un bug</a>
        </nav>
      </div>
    </footer>

    <script>
      (function () {
        // 1. Interactive LinkGrabber scenario switcher
        var scenarios = {
          archive: {
            inCount: '6 lignes copiées',
            raw:
              'https://1fichier.com/?b44p1&utm_source=forum&fbclid=99a#top\\n' +
              'https://gofile.io/d/b44p1/Blender_4.4_Studio_Assets.part1.rar\\n' +
              'https://1fichier.com/?b44p1&utm_source=forum\\n' +
              'https://1fichier.com/?b44p2&utm_medium=share\\n' +
              'https://gofile.io/d/b44p2/Blender_4.4_Studio_Assets.part2.rar\\n' +
              'https://rapidgator.net/file/pub91/LISEZMOI_SPAM.nfo',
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
            raw:
              'https://releases.ubuntu.com/26.04/ubuntu-26.04-desktop-amd64.iso?ref=newsletter\\n' +
              'https://mirror.eu.ubuntu.com/26.04/ubuntu-26.04-desktop-amd64.iso\\n' +
              'https://releases.ubuntu.com/26.04/SHA256SUMS.gpg\\n' +
              'https://releases.ubuntu.com/26.04/ubuntu-26.04-desktop-amd64.iso?ref=newsletter',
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

        var scenarioBtns = document.querySelectorAll('.scenario-btn');
        var rawEl = document.getElementById('demo-raw');
        var inCountEl = document.getElementById('demo-in-count');
        var outBadgeEl = document.getElementById('demo-out-badge');
        var pkgNameEl = document.getElementById('demo-pkg-name');
        var routeEl = document.getElementById('demo-route');
        var filesEl = document.getElementById('demo-files');
        var summaryEl = document.getElementById('demo-summary');

        function renderScenario(key) {
          var data = scenarios[key];
          if (!data || !rawEl || !filesEl || !summaryEl) return;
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
          data.summary.forEach(function (item) {
            var span = document.createElement('span');
            span.textContent = item;
            summaryEl.appendChild(span);
          });

          scenarioBtns.forEach(function (btn) {
            btn.setAttribute('aria-pressed', btn.getAttribute('data-scenario') === key ? 'true' : 'false');
          });
        }

        scenarioBtns.forEach(function (btn) {
          btn.addEventListener('click', function () {
            renderScenario(btn.getAttribute('data-scenario'));
          });
        });

        // 2. Accessible OS Download Tabs (with hidden="until-found" + beforematch sync)
        var tablist = document.querySelector('[role="tablist"]');
        var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
        var panels = Array.prototype.slice.call(document.querySelectorAll('[role="tabpanel"]'));

        function activateTab(targetTab, shouldFocus) {
          tabs.forEach(function (tab) {
            var selected = tab === targetTab;
            tab.setAttribute('aria-selected', selected ? 'true' : 'false');
            tab.setAttribute('tabindex', selected ? '0' : '-1');
            var panelId = tab.getAttribute('aria-controls');
            var panel = panelId ? document.getElementById(panelId) : null;
            if (panel) {
              if (selected) {
                panel.removeAttribute('hidden');
              } else {
                panel.setAttribute('hidden', 'until-found');
              }
            }
          });
          if (shouldFocus) {
            targetTab.focus();
          }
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
 * (real compiled rdownloader.ico + RDownloader-Setup.cmd + RDownloader-Setup.ps1 + rdownloader.nsi + build script).
 */
export async function downloadWindowsInstallerZip(version = RDOWNLOADER_VERSION): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder('RDownloader-Setup-Windows');
  if (!root) return;

  root.file('rdownloader.ico', base64ToUint8Array(RDOWNLOADER_ICO_BASE64));
  root.file('rdownloader-logo.svg', RDOWNLOADER_LOGO_SVG);
  root.file('RDownloader-Setup.cmd', buildWindowsCmdLauncher());
  root.file('RDownloader-Setup.ps1', buildWindowsPowerShellInstaller(version));
  root.file('rdownloader.nsi', buildNsisInstallerScript(version));
  root.file('build-installer.ps1', buildWindowsBuildScript(version));
  root.file('README.txt', buildInstallerReadme(version));

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `RDownloader-Setup-Windows-v${version}.zip`;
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
  version = RDOWNLOADER_VERSION
): Promise<void> {
  const zip = new JSZip();
  const docs = zip.folder('docs');
  if (!docs) return;

  docs.file('.nojekyll', '');
  docs.file('index.html', buildGitHubPagesHtml(version));
  docs.file('rdownloader-logo.svg', RDOWNLOADER_LOGO_SVG);
  docs.file('favicon.ico', base64ToUint8Array(RDOWNLOADER_ICO_BASE64));

  // Embed real pre-built Windows installer ZIP inside docs/ so the CTA works immediately on GitHub Pages
  const instZip = new JSZip();
  const instRoot = instZip.folder('RDownloader-Setup-Windows');
  if (instRoot) {
    instRoot.file('rdownloader.ico', base64ToUint8Array(RDOWNLOADER_ICO_BASE64));
    instRoot.file('rdownloader-logo.svg', RDOWNLOADER_LOGO_SVG);
    instRoot.file('RDownloader-Setup.cmd', buildWindowsCmdLauncher());
    instRoot.file('RDownloader-Setup.ps1', buildWindowsPowerShellInstaller(version));
    instRoot.file('rdownloader.nsi', buildNsisInstallerScript(version));
    instRoot.file('build-installer.ps1', buildWindowsBuildScript(version));
    instRoot.file('README.txt', buildInstallerReadme(version));
  }
  const instBytes = await instZip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  docs.file('RDownloader-Setup-Windows.zip', instBytes);

  try {
    const resp = await fetch(previewImageUrl);
    if (resp.ok) {
      const buf = await resp.arrayBuffer();
      docs.file('app-preview.png', buf);
    }
    const webpUrl = previewImageUrl.replace(/\.png$/i, '.webp');
    if (webpUrl !== previewImageUrl) {
      const webpResp = await fetch(webpUrl);
      if (webpResp.ok) {
        docs.file('app-preview.webp', await webpResp.arrayBuffer());
      }
    }
  } catch {
    // Skip fetch in offline unit-test environments
  }

  zip.file('.github/workflows/deploy-pages.yml', buildGitHubActionsPagesYml());
  zip.file('.github/workflows/release-installer.yml', buildGitHubActionsReleaseYml());

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `rdownloader-github-pages-v${version}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
