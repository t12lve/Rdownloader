# Compile BloodDownloader en binaire natif Blood + installeur NSIS léger
$ErrorActionPreference = "Stop"

Write-Host "[1/3] Compilation Blood native..." -ForegroundColor Cyan
Push-Location native
blood build -o blooddownloader.exe
Pop-Location

New-Item -ItemType Directory -Path "dist-installer" -Force | Out-Null

if (Get-Command makensis -ErrorAction SilentlyContinue) {
  Write-Host "[2/3] Empaquetage NSIS LZMA solide avec blooddownloader.ico..." -ForegroundColor Cyan
  makensis installer\blooddownloader.nsi
  Write-Host "[3/3] Installeur prêt : dist-installer\BloodDownloader-Setup-x64.exe (v2.1.0)" -ForegroundColor Green
} else {
  Write-Host "NSIS non détecté : génération de l'installeur natif PowerShell dans dist-installer\BloodDownloader-Setup-Windows..." -ForegroundColor Yellow
  $Out = "dist-installer\BloodDownloader-Setup-Windows"
  New-Item -ItemType Directory -Path $Out -Force | Out-Null
  Copy-Item "native\blooddownloader.exe" $Out -Force
  Copy-Item "installer\blooddownloader.ico" $Out -Force
  Copy-Item "installer\blooddownloader-logo.svg" $Out -Force
  Copy-Item "installer\BloodDownloader-Setup.cmd" $Out -Force
  Copy-Item "installer\BloodDownloader-Setup.ps1" $Out -Force
  Compress-Archive -Path "$Out\*" -DestinationPath "dist-installer\BloodDownloader-Setup-x64-v2.1.0.zip" -Force
  Write-Host "[3/3] Archive prête : dist-installer\BloodDownloader-Setup-x64-v2.1.0.zip" -ForegroundColor Green
}
