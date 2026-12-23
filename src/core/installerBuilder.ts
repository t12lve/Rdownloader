import JSZip from 'jszip';
import { RDOWNLOADER_LOGO_SVG } from '../components/RDownloaderLogo';
import { RDOWNLOADER_ICO_BASE64 } from './installerIconData';

export const RDOWNLOADER_VERSION = '1.0.0';

export interface ColorCharterSwatch {
  id: string;
  name: string;
  hex: string;
  hueDeg: number | null;
  role: string;
}

/**
 * Brand palette derived from the RDownloader SVG logo (#EA580C)
 * paired with 2 strictly opposite colors (180° apart on the hue wheel:
 * Cobalt Arctique 224° <-> Ambre Doré 44°) over Desktop.fm's monochrome stage.
 */
export const RDOWNLOADER_BRAND_CHARTER: {
  logoAccent: ColorCharterSwatch;
  oppositePair: [ColorCharterSwatch, ColorCharterSwatch];
  monochromeSurfaces: ColorCharterSwatch[];
} = {
  logoAccent: {
    id: 'rust-accent',
    name: 'Rust Forge',
    hex: '#EA580C',
    hueDeg: 21,
    role: 'Accent issu du logo — faisceaux laser 3D & cœur de marque',
  },
  oppositePair: [
    {
      id: 'cobalt-pole',
      name: 'Cobalt Arctique',
      hex: '#1D4ED8',
      hueDeg: 224,
      role: 'Pôle froid (224°) — reflet spéculaire gauche & précision système',
    },
    {
      id: 'amber-pole',
      name: 'Ambre Doré',
      hex: '#D99B06',
      hueDeg: 44,
      role: 'Pôle chaud opposé à 180° (44°) — reflet droit & énergie thermique',
    },
  ],
  monochromeSurfaces: [
    {
      id: 'canvas-mist',
      name: 'Canvas Mist',
      hex: '#F1F2F3',
      hueDeg: null,
      role: 'Fond de scène principal Desktop.fm',
    },
    {
      id: 'pure-white',
      name: 'Pure White',
      hex: '#FFFFFF',
      hueDeg: null,
      role: 'Carte fenêtre applicative (radius 25px)',
    },
    {
      id: 'carbon-black',
      name: 'Carbon Black',
      hex: '#111111',
      hueDeg: null,
      role: 'Typographie 800 & bouton CTA unique (radius 20px)',
    },
  ],
};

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
 * Generates the complete, standalone, zero-dependency GitHub Pages landing page HTML
 * following the Desktop.fm style reference adapted to the RDownloader logo (#EA580C)
 * and its two opposite chromatic poles (#1D4ED8 Cobalt Arctique <-> #D99B06 Ambre Doré).
 */
export function buildGitHubPagesHtml(version = RDOWNLOADER_VERSION): string {
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>RDownloader — Gestionnaire de téléchargements natif Rust</title>
    <meta
      name="description"
      content="RDownloader — Alternative native Rust à JDownloader pour Windows, Linux et macOS. Installeur rapide et léger dans Program Files avec désinstalleur classique."
    />
    <meta property="og:title" content="RDownloader — Natif Rust" />
    <meta
      property="og:description"
      content="Téléchargeur multi-segments natif Rust sans JVM. Installeur rapide et léger avec logo et désinstalleur Windows classique."
    />
    <meta property="og:url" content="https://t12lve.github.io/Rdownloader/" />
    <meta property="og:image" content="https://t12lve.github.io/Rdownloader/hero-disc.jpg" />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="RDownloader — Natif Rust" />
    <meta name="twitter:image" content="https://t12lve.github.io/Rdownloader/hero-disc.jpg" />
    <link rel="icon" type="image/x-icon" href="./favicon.ico" />
    <style>
      :root {
        /* Desktop.fm Monochrome System */
        --color-canvas-mist: #f1f2f3;
        --color-carbon-black: #111111;
        --color-pure-white: #ffffff;
        --color-graphite: #2d2d2d;
        --color-pale-stone: #dddddd;
        --color-silver-mist: #b4b4b4;

        /* RDownloader Logo-Derived Brand Polarity */
        --color-logo-accent: #ea580c;
        --color-pole-cobalt: #1d4ed8;
        --color-pole-amber: #d99b06;

        /* Typography */
        --font-sans: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
        --font-mono: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;

        /* Spacing & Radii */
        --space-5: 5px;
        --space-8: 8px;
        --space-10: 10px;
        --space-20: 20px;
        --space-30: 30px;

        --radius-default: 1.5px;
        --radius-window-chrome: 13px;
        --radius-buttons: 20px;
        --radius-cards: 25px;

        /* Elevation */
        --shadow-window: 0 1px 3px rgba(17, 17, 17, 0.08), 0 4px 12px rgba(17, 17, 17, 0.06);
      }

      *,
      *::before,
      *::after {
        box-sizing: border-box;
      }

      html {
        scroll-behavior: smooth;
        background: var(--color-canvas-mist);
        color: var(--color-carbon-black);
      }

      body {
        margin: 0;
        font-family: var(--font-sans);
        font-weight: 700;
        line-height: 1.25;
        background: var(--color-canvas-mist);
        color: var(--color-carbon-black);
        -webkit-font-smoothing: antialiased;
        overflow-x: hidden;
      }

      /* ─── HERO RENDER STAGE (Full-bleed Desktop.fm single-screen composition) ─── */
      .hero-stage {
        min-height: 100svh;
        width: 100%;
        background: var(--color-canvas-mist);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: var(--space-30) var(--space-20);
        position: relative;
      }

      .disc-viewport {
        width: min(860px, 94vw);
        height: min(56vh, 490px);
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
        perspective: 1100px;
      }

      .disc-render {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
        user-select: none;
        pointer-events: none;
        /* Seamless edge feather into #F1F2F3 Canvas Mist — zero visible box border */
        -webkit-mask-image: radial-gradient(ellipse 62% 70% at 50% 50%, #000 66%, transparent 98%);
        mask-image: radial-gradient(ellipse 62% 70% at 50% 50%, #000 66%, transparent 98%);
        transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1);
        will-change: transform;
      }

      /* ─── APP WINDOW CARD (25px radius, 10px padding, macOS traffic dots, 1 CTA) ─── */
      .window-card {
        margin-top: var(--space-30);
        width: 248px;
        background: var(--color-pure-white);
        border-radius: var(--radius-cards);
        padding: var(--space-10);
        box-shadow: var(--shadow-window);
        display: flex;
        flex-direction: column;
      }

      .window-titlebar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 4px 8px 10px 8px;
        border-bottom: 2px solid var(--color-pale-stone);
      }

      .traffic-lights {
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }

      .traffic-dot {
        width: 6px;
        height: 6px;
        border-radius: var(--radius-default);
        display: inline-block;
      }

      .traffic-dot.muted {
        background: var(--color-silver-mist);
      }

      .traffic-dot.dark {
        background: var(--color-graphite);
      }

      .window-serial {
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 800;
        line-height: 1.25;
        color: var(--color-graphite);
        letter-spacing: 0;
      }

      .window-body {
        padding: 18px 10px 10px 10px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 16px;
      }

      .brand-lockup {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
      }

      .brand-logo {
        width: 26px;
        height: 26px;
        display: block;
        flex-shrink: 0;
      }

      .brand-wordmark {
        margin: 0;
        font-size: 28px;
        font-weight: 800;
        line-height: 1.25;
        letter-spacing: -0.036em;
        color: var(--color-carbon-black);
        white-space: nowrap;
      }

      .cta-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        background: var(--color-carbon-black);
        color: var(--color-pure-white);
        text-decoration: none;
        font-family: var(--font-sans);
        font-size: 12px;
        font-weight: 800;
        line-height: 1.25;
        letter-spacing: 0;
        padding: 10px 20px;
        border-radius: var(--radius-buttons);
        border: 0;
        cursor: pointer;
        white-space: nowrap;
        transition: transform 150ms cubic-bezier(0.16, 1, 0.3, 1);
      }

      .cta-button:hover {
        transform: translateY(-1px);
      }

      .cta-button:focus-visible {
        outline: 2px solid var(--color-logo-accent);
        outline-offset: 3px;
      }

      .cta-chevron {
        font-size: 12px;
        font-weight: 800;
        line-height: 1;
        margin-left: 2px;
      }

      .hero-meta-cue {
        margin-top: var(--space-20);
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 800;
        color: var(--color-graphite);
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .hero-meta-cue a {
        color: var(--color-graphite);
        text-decoration: none;
      }

      .hero-meta-cue a:hover {
        color: var(--color-carbon-black);
      }

      /* ─── BELOW-THE-FOLD ARCHITECTURAL SPEC SHEET (Quiet Desktop.fm Dossier) ─── */
      .spec-sheet {
        width: 100%;
        border-top: 2px solid var(--color-pale-stone);
        padding: 64px 20px 56px 20px;
      }

      .spec-inner {
        max-width: 920px;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        gap: 48px;
      }

      .spec-header {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: 16px;
        padding-bottom: 16px;
        border-bottom: 2px solid var(--color-pale-stone);
      }

      .spec-title {
        margin: 0;
        font-size: 28px;
        font-weight: 800;
        letter-spacing: -0.036em;
        line-height: 1.25;
        color: var(--color-carbon-black);
      }

      .spec-serial {
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 800;
        color: var(--color-graphite);
      }

      .spec-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 30px;
      }

      .spec-item {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .spec-label {
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 800;
        color: var(--color-graphite);
      }

      .spec-value {
        margin: 0;
        font-size: 18px;
        font-weight: 800;
        letter-spacing: -0.016em;
        color: var(--color-carbon-black);
      }

      .spec-copy {
        margin: 0;
        font-size: 14px;
        font-weight: 500;
        line-height: 1.45;
        color: var(--color-graphite);
      }

      /* ─── LOGO-DERIVED CHROMATIC CHARTER (Accent + 2 Opposite Poles 180°) ─── */
      .charter-row {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 20px;
      }

      .swatch-block {
        background: var(--color-pure-white);
        border-radius: var(--radius-window-chrome);
        padding: 16px;
        box-shadow: var(--shadow-window);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .swatch-bar {
        height: 10px;
        width: 100%;
        border-radius: var(--radius-default);
      }

      .swatch-head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
      }

      .swatch-name {
        font-size: 16px;
        font-weight: 800;
        letter-spacing: -0.016em;
        color: var(--color-carbon-black);
      }

      .swatch-hex {
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 800;
        color: var(--color-graphite);
      }

      .swatch-role {
        margin: 0;
        font-size: 12px;
        font-weight: 500;
        line-height: 1.35;
        color: var(--color-graphite);
      }

      /* ─── QUICK INSTALL COMMAND STRIP ─── */
      .cmd-bar {
        background: var(--color-pure-white);
        border-radius: var(--radius-window-chrome);
        padding: 14px 16px;
        box-shadow: var(--shadow-window);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .cmd-code {
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 800;
        color: var(--color-carbon-black);
        overflow-x: auto;
      }

      .cmd-copy {
        background: var(--color-canvas-mist);
        color: var(--color-carbon-black);
        border: 0;
        border-radius: var(--radius-default);
        padding: 8px 12px;
        font-family: var(--font-sans);
        font-size: 12px;
        font-weight: 800;
        cursor: pointer;
        white-space: nowrap;
      }

      .cmd-copy:hover {
        background: var(--color-pale-stone);
      }

      .site-footer {
        border-top: 2px solid var(--color-pale-stone);
        padding: 24px 20px;
        font-size: 12px;
        font-weight: 700;
        color: var(--color-graphite);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        max-width: 960px;
        margin: 0 auto;
      }

      .site-footer a {
        color: var(--color-graphite);
        text-decoration: none;
      }

      .site-footer a:hover {
        color: var(--color-carbon-black);
      }

      @media (max-width: 768px) {
        .disc-viewport {
          height: min(44vh, 340px);
        }
        .spec-grid,
        .charter-row {
          grid-template-columns: 1fr;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        html {
          scroll-behavior: auto;
        }
        .disc-render,
        .cta-button {
          transition: none;
        }
      }
    </style>
  </head>
  <body>
    <!-- HERO RENDER STAGE — Pure Desktop.fm composition -->
    <main class="hero-stage">
      <div class="disc-viewport" aria-label="Disque optique chromé RDownloader 3D">
        <img
          id="hero-disc"
          class="disc-render"
          src="./hero-disc.jpg"
          alt="Disque métallique chromé RDownloader avec faisceaux laser orange Rust, reflets bleu cobalt et ambre doré"
          width="1376"
          height="768"
          decoding="async"
        />
      </div>

      <!-- Single Elevated App Window Card (25px radius, macOS traffic dots, 1 Carbon Black CTA) -->
      <section class="window-card" aria-label="Télécharger RDownloader">
        <div class="window-titlebar">
          <div class="traffic-lights" aria-hidden="true">
            <span class="traffic-dot muted"></span>
            <span class="traffic-dot dark"></span>
            <span class="traffic-dot dark"></span>
          </div>
          <span class="window-serial">v${version}</span>
        </div>

        <div class="window-body">
          <div class="brand-lockup">
            <img
              class="brand-logo"
              src="./rdownloader-logo.svg"
              alt=""
              width="26"
              height="26"
            />
            <h1 class="brand-wordmark">RDownloader</h1>
          </div>

          <a
            class="cta-button"
            href="./RDownloader-Setup-Windows.zip"
            download="RDownloader-Setup-Windows.zip"
          >
            <span>Installer · Win x64</span>
            <span class="cta-chevron" aria-hidden="true">›</span>
          </a>
        </div>
      </section>

      <div class="hero-meta-cue">
        <span>Rust natif</span>
        <span aria-hidden="true">·</span>
        <a href="./app/">Démo Web</a>
        <span aria-hidden="true">·</span>
        <a href="https://github.com/t12lve/Rdownloader/releases/latest">Releases</a>
        <span aria-hidden="true">·</span>
        <a href="#details">Spécifications</a>
      </div>
    </main>

    <!-- QUIET BELOW-THE-FOLD SPECIFICATION & BRAND CHARTER -->
    <section id="details" class="spec-sheet" aria-label="Spécifications installeur et charte">
      <div class="spec-inner">
        <div class="spec-header">
          <h2 class="spec-title">Installeur rapide &amp; léger</h2>
          <span class="spec-serial">NSIS LZMA · x86_64 · 0 JVM</span>
        </div>

        <div class="spec-grid">
          <article class="spec-item">
            <span class="spec-label">01 · INSTALLATION</span>
            <h3 class="spec-value">C:\\Program Files\\RDownloader</h3>
            <p class="spec-copy">
              Installation propre dans Program Files avec icône native multi-résolution (16–256 px), raccourcis Bureau et Menu Démarrer.
            </p>
          </article>

          <article class="spec-item">
            <span class="spec-label">02 · DÉSINSTALLEUR CLASSIQUE</span>
            <h3 class="spec-value">Applications Windows</h3>
            <p class="spec-copy">
              Enregistrement complet dans le Panneau de configuration et Paramètres Windows avec Uninstall.exe et nettoyage intégral du registre.
            </p>
          </article>

          <article class="spec-item">
            <span class="spec-label">03 · CONTENEURS &amp; MCP</span>
            <h3 class="spec-value">.dlc · .crawljob · .meta4</h3>
            <p class="spec-copy">
              Association automatique des conteneurs JDownloader, anti-veille natif, 149 hébergeurs, 20 langues et serveur MCP stdio intégré.
            </p>
          </article>
        </div>

        <div class="cmd-bar">
          <code id="install-cmd" class="cmd-code">powershell -ExecutionPolicy Bypass -File .\\RDownloader-Setup.ps1</code>
          <button id="copy-cmd-btn" type="button" class="cmd-copy">Copier</button>
        </div>

        <div class="spec-header">
          <h2 class="spec-title">Charte dérivée du logo</h2>
          <span class="spec-serial">ACCENT 21° · POLARITÉ 224° ↔ 44° (180°)</span>
        </div>

        <div class="charter-row">
          <div class="swatch-block">
            <div class="swatch-bar" style="background: #ea580c"></div>
            <div class="swatch-head">
              <span class="swatch-name">Rust Forge</span>
              <span class="swatch-hex">#EA580C</span>
            </div>
            <p class="swatch-role">Couleur accent du logo RDownloader — faisceaux laser du rendu 3D et anneau de focus.</p>
          </div>

          <div class="swatch-block">
            <div class="swatch-bar" style="background: #1d4ed8"></div>
            <div class="swatch-head">
              <span class="swatch-name">Cobalt Arctique</span>
              <span class="swatch-hex">#1D4ED8</span>
            </div>
            <p class="swatch-role">Pôle froid (224°) — reflet spéculaire bleu sur le biseau gauche du disque métallique.</p>
          </div>

          <div class="swatch-block">
            <div class="swatch-bar" style="background: #d99b06"></div>
            <div class="swatch-head">
              <span class="swatch-name">Ambre Doré</span>
              <span class="swatch-hex">#D99B06</span>
            </div>
            <p class="swatch-role">Pôle chaud opposé à 180° (44°) — reflet doré sur le biseau droit du disque.</p>
          </div>
        </div>
      </div>
    </section>

    <footer class="site-footer">
      <span>RDownloader v${version} · Windows / Linux / macOS</span>
      <span>
        MIT / Apache-2.0 ·
        <a href="https://github.com/t12lve/Rdownloader">GitHub</a> ·
        <a href="https://github.com/t12lve/Rdownloader/releases/latest">Releases</a> ·
        <a href="./app/">Application Web</a>
      </span>
    </footer>

    <script>
      (function () {
        var copyBtn = document.getElementById('copy-cmd-btn');
        var cmdEl = document.getElementById('install-cmd');
        if (copyBtn && cmdEl) {
          copyBtn.addEventListener('click', function () {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(cmdEl.textContent || '');
            }
            copyBtn.textContent = 'Copié';
            setTimeout(function () {
              copyBtn.textContent = 'Copier';
            }, 1800);
          });
        }

        // Subtle keynote parallax tilt on pointer move (respects prefers-reduced-motion)
        var disc = document.getElementById('hero-disc');
        var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (disc && !reduced) {
          window.addEventListener(
            'pointermove',
            function (e) {
              var rx = (e.clientY / window.innerHeight - 0.5) * -4.5;
              var ry = (e.clientX / window.innerWidth - 0.5) * 6;
              disc.style.transform = 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
            },
            { passive: true }
          );
        }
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
  heroImageUrl: string,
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
    const resp = await fetch(heroImageUrl);
    if (resp.ok) {
      const buf = await resp.arrayBuffer();
      docs.file('hero-disc.jpg', buf);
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
