; BloodDownloader — Native Windows Installer (NSIS 3+)
; Target: C:\Program Files\BloodDownloader + Classic Windows Uninstaller + Embedded Ruby Icon (.ico)
Unicode True
!include "MUI2.nsh"
!include "x64.nsh"

!ifndef APP_VERSION
  !define APP_VERSION "2.2.0"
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
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\BloodDownloader"

Name "${APP_NAME} ${APP_VERSION}"
OutFile "${OUT_FILE}"
InstallDir "$PROGRAMFILES64\${APP_NAME}"
InstallDirRegKey HKLM "${UNINSTALL_KEY}" "InstallLocation"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 32
ShowInstDetails show
ShowUninstDetails show

; Embed BloodDownloader Ruby Crest in Installer, Uninstaller & Window Header
!define MUI_ICON "${APP_ICON}"
!define MUI_UNICON "${APP_ICON}"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP_EXE}"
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
  File "${WIN_STAGE_DIR}/${APP_EXE}"
  File "${WIN_STAGE_DIR}/${APP_CLI}"
  File "${APP_ICON}"
  File "blooddownloader-logo.svg"

  ; Generate classic Windows Uninstaller in Program Files
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  ; Start Menu & Desktop shortcuts with BloodDownloader Logo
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
  WriteRegDWORD HKLM "${UNINSTALL_KEY}" "EstimatedSize" 16500

  ; JDownloader-compatible file associations (.dlc, .ccf, .rsdf, .crawljob, .meta4, .metalink)
  WriteRegStr HKCR "BloodDownloader.Container" "" "Conteneur de liens BloodDownloader"
  WriteRegStr HKCR "BloodDownloader.Container\DefaultIcon" "" "$INSTDIR\${APP_ICON},0"
  WriteRegStr HKCR "BloodDownloader.Container\shell\open\command" "" '"$INSTDIR\${APP_CLI}" --open-container "%1"'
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
  Delete "$DESKTOP\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\${APP_NAME}\Désinstaller ${APP_NAME}.lnk"
  RMDir "$SMPROGRAMS\${APP_NAME}"

  ; Remove installed files & directory from Program Files
  Delete "$INSTDIR\${APP_EXE}"
  Delete "$INSTDIR\${APP_CLI}"
  Delete "$INSTDIR\${APP_ICON}"
  Delete "$INSTDIR\blooddownloader-logo.svg"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"

  ; Clean Windows Add/Remove Programs & File Associations
  DeleteRegKey HKLM "${UNINSTALL_KEY}"
  DeleteRegKey HKCR "BloodDownloader.Container"
  DeleteRegKey HKCR ".dlc"
  DeleteRegKey HKCR ".ccf"
  DeleteRegKey HKCR ".rsdf"
  DeleteRegKey HKCR ".crawljob"
  DeleteRegKey HKCR ".meta4"
  DeleteRegKey HKCR ".metalink"

  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
SectionEnd
