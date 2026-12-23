; RDownloader — Fast & Lightweight Native Windows Installer (NSIS 3+)
; Target: C:\Program Files\RDownloader + Classic Windows Uninstaller + Embedded Logo (.ico)
Unicode True
!include "MUI2.nsh"
!include "x64.nsh"

!define APP_NAME "RDownloader"
!define APP_VERSION "1.0.0"
!define APP_PUBLISHER "RDownloader Contributors"
!define APP_EXE "rdownloader.exe"
!define APP_ICON "rdownloader.ico"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\RDownloader"

Name "${APP_NAME} ${APP_VERSION}"
OutFile "..\dist-installer\RDownloader-Setup-x64.exe"
InstallDir "$PROGRAMFILES64\${APP_NAME}"
InstallDirRegKey HKLM "${UNINSTALL_KEY}" "InstallLocation"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 32
ShowInstDetails show
ShowUninstDetails show

; Embed RDownloader Logo in Installer, Uninstaller & Window Header
!define MUI_ICON "${APP_ICON}"
!define MUI_UNICON "${APP_ICON}"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP_EXE}"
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
  File "..\target\x86_64-pc-windows-msvc\release\${APP_EXE}"
  File "${APP_ICON}"
  File "rdownloader-logo.svg"

  ; Generate classic Windows Uninstaller in Program Files
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  ; Start Menu & Desktop shortcuts with RDownloader Logo
  CreateDirectory "$SMPROGRAMS\${APP_NAME}"
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_ICON}" 0
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\Désinstaller ${APP_NAME}.lnk" "$INSTDIR\Uninstall.exe" "" "$INSTDIR\${APP_ICON}" 0
  CreateShortCut "$DESKTOP\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_ICON}" 0

  ; Classic Windows Add/Remove Programs (Apps & Features) registration
  WriteRegStr HKLM "${UNINSTALL_KEY}" "DisplayName" "${APP_NAME}"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "Publisher" "${APP_PUBLISHER}"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\${APP_ICON}"
  WriteRegStr HKLM "${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKLM "${UNINSTALL_KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKLM "${UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINSTALL_KEY}" "NoRepair" 1
  WriteRegDWORD HKLM "${UNINSTALL_KEY}" "EstimatedSize" 9800

  ; JDownloader-compatible file associations (.dlc, .ccf, .rsdf, .crawljob, .meta4, .metalink)
  WriteRegStr HKCR "RDownloader.Container" "" "Conteneur de liens RDownloader"
  WriteRegStr HKCR "RDownloader.Container\DefaultIcon" "" "$INSTDIR\${APP_ICON},0"
  WriteRegStr HKCR "RDownloader.Container\shell\open\command" "" '"$INSTDIR\${APP_EXE}" --open-container "%1"'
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
  Delete "$DESKTOP\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\${APP_NAME}\Désinstaller ${APP_NAME}.lnk"
  RMDir "$SMPROGRAMS\${APP_NAME}"

  ; Remove installed files & directory from Program Files
  Delete "$INSTDIR\${APP_EXE}"
  Delete "$INSTDIR\${APP_ICON}"
  Delete "$INSTDIR\rdownloader-logo.svg"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"

  ; Clean Windows Add/Remove Programs & File Associations
  DeleteRegKey HKLM "${UNINSTALL_KEY}"
  DeleteRegKey HKCR "RDownloader.Container"
  DeleteRegKey HKCR ".dlc"
  DeleteRegKey HKCR ".ccf"
  DeleteRegKey HKCR ".rsdf"
  DeleteRegKey HKCR ".crawljob"
  DeleteRegKey HKCR ".meta4"
  DeleteRegKey HKCR ".metalink"

  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
SectionEnd
