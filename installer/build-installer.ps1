# Compile RDownloader en binaire Rust natif + installeur NSIS léger (< 4 Mo)
$ErrorActionPreference = "Stop"

Write-Host "[1/3] Compilation Cargo Release (x86_64-pc-windows-msvc)..." -ForegroundColor Cyan
cargo build --release --target x86_64-pc-windows-msvc

New-Item -ItemType Directory -Path "dist-installer" -Force | Out-Null

if (Get-Command makensis -ErrorAction SilentlyContinue) {
  Write-Host "[2/3] Empaquetage NSIS LZMA solide avec rdownloader.ico..." -ForegroundColor Cyan
  makensis installer\rdownloader.nsi
  Write-Host "[3/3] Installeur prêt : dist-installer\RDownloader-Setup-x64.exe (v2.0.0)" -ForegroundColor Green
} else {
  Write-Host "NSIS non détecté : génération de l'installeur natif PowerShell dans dist-installer\RDownloader-Setup-Windows..." -ForegroundColor Yellow
  $Out = "dist-installer\RDownloader-Setup-Windows"
  New-Item -ItemType Directory -Path $Out -Force | Out-Null
  Copy-Item "target\x86_64-pc-windows-msvc\release\rdownloader.exe" $Out -Force
  Copy-Item "installer\rdownloader.ico" $Out -Force
  Copy-Item "installer\rdownloader-logo.svg" $Out -Force
  Copy-Item "installer\RDownloader-Setup.cmd" $Out -Force
  Copy-Item "installer\RDownloader-Setup.ps1" $Out -Force
  Compress-Archive -Path "$Out\*" -DestinationPath "dist-installer\RDownloader-Setup-x64-v2.0.0.zip" -Force
  Write-Host "[3/3] Archive prête : dist-installer\RDownloader-Setup-x64-v2.0.0.zip" -ForegroundColor Green
}
