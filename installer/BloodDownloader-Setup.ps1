# BloodDownloader 2.2.0 — Installeur Rapide & Léger Windows (Program Files + Uninstaller classique)
param(
  [switch]$Uninstall,
  [switch]$Silent
)

$ErrorActionPreference = "Stop"
$AppName = "BloodDownloader"
$AppVersion = "2.2.0"
$Publisher = "BloodDownloader Contributors"
$InstallDir = Join-Path $env:ProgramFiles $AppName
$UninstRegPath = "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\$AppName"
$StartMenuDir = Join-Path $env:ProgramData "Microsoft\Windows\Start Menu\Programs\$AppName"
$DesktopShortcut = Join-Path ([Environment]::GetFolderPath("CommonDesktopDirectory")) "$AppName.lnk"

function Ensure-Admin {
  $current = [Security.Principal.WindowsIdentity]::GetCurrent()
  $principal = New-Object Security.Principal.WindowsPrincipal($current)
  if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    $argsList = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$PSCommandPath`"")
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
    Remove-Item "Registry::HKEY_CLASSES_ROOT\$ext" -Recurse -Force -ErrorAction SilentlyContinue
  }
  Remove-Item "Registry::HKEY_CLASSES_ROOT\BloodDownloader.Container" -Recurse -Force -ErrorAction SilentlyContinue
  if (Test-Path $InstallDir) {
    Start-Process cmd.exe -ArgumentList "/c timeout /t 1 /nobreak >nul & rmdir /s /q `"$InstallDir`"" -WindowStyle Hidden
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
  Set-Content -Path $LauncherCmd -Encoding ASCII -Value "@echo off`r`nstart `"`" `"https://t12lve.github.io/Rdownloader/app/`"`r`n"
  $LaunchTarget = $LauncherCmd
}

# Install classic uninstaller inside Program Files\BloodDownloader
$UninstallPs1 = Join-Path $InstallDir "Uninstall.ps1"
$UninstallCmd = Join-Path $InstallDir "Uninstall.cmd"
Copy-Item $PSCommandPath $UninstallPs1 -Force
Set-Content -Path $UninstallCmd -Encoding ASCII -Value "@echo off`r`npowershell.exe -NoProfile -ExecutionPolicy Bypass -File `"%~dp0Uninstall.ps1`" -Uninstall`r`n"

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
Set-ItemProperty -Path $UninstRegPath -Name "UninstallString" -Value "`"$UninstallCmd`""
Set-ItemProperty -Path $UninstRegPath -Name "QuietUninstallString" -Value "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$UninstallPs1`" -Uninstall -Silent"
Set-ItemProperty -Path $UninstRegPath -Name "NoModify" -Value 1 -Type DWord
Set-ItemProperty -Path $UninstRegPath -Name "NoRepair" -Value 1 -Type DWord
Set-ItemProperty -Path $UninstRegPath -Name "EstimatedSize" -Value 4800 -Type DWord

# File associations (.dlc, .ccf, .rsdf, .crawljob, .meta4, .metalink)
New-Item -Path "Registry::HKEY_CLASSES_ROOT\BloodDownloader.Container\DefaultIcon" -Force | Out-Null
Set-ItemProperty -Path "Registry::HKEY_CLASSES_ROOT\BloodDownloader.Container" -Name "(Default)" -Value "Conteneur BloodDownloader"
Set-ItemProperty -Path "Registry::HKEY_CLASSES_ROOT\BloodDownloader.Container\DefaultIcon" -Name "(Default)" -Value "$IconPath,0"
New-Item -Path "Registry::HKEY_CLASSES_ROOT\BloodDownloader.Container\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path "Registry::HKEY_CLASSES_ROOT\BloodDownloader.Container\shell\open\command" -Name "(Default)" -Value "`"$LaunchTarget`" --open-container `"%1`""
foreach ($ext in @(".dlc", ".ccf", ".rsdf", ".crawljob", ".meta4", ".metalink")) {
  New-Item -Path "Registry::HKEY_CLASSES_ROOT\$ext" -Force | Out-Null
  Set-ItemProperty -Path "Registry::HKEY_CLASSES_ROOT\$ext" -Name "(Default)" -Value "BloodDownloader.Container"
}

Write-Host "BloodDownloader $AppVersion installé dans $InstallDir (désinstalleur enregistré dans Windows)." -ForegroundColor Green
if (-not $Silent) {
  Read-Host "Appuyez sur Entrée pour terminer"
}
