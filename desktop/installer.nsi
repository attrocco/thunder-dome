Unicode true
!include "MUI2.nsh"
!define APPNAME "Thunder Dome"
!define VERSION "1.1.0-alpha"
!define EXE "Thunder Dome.exe"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\ThunderDome"
Name "${APPNAME}"
OutFile "dist\Thunder-Dome-Setup-${VERSION}.exe"
InstallDir "$LOCALAPPDATA\Programs\${APPNAME}"
InstallDirRegKey HKCU "Software\ThunderDome" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion "1.1.0.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "${APPNAME} installer"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "CompanyName" "${APPNAME}"
VIAddVersionKey "LegalCopyright" "${APPNAME}"
!define MUI_ICON "build\icon.ico"
!define MUI_UNICON "build\icon.ico"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Open Thunder Dome"
!define MUI_PAGE_CUSTOMFUNCTION_PRE SkipIfUpgrade
!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_CUSTOMFUNCTION_PRE SkipIfUpgrade
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Var UPGRADE
Function .onInit
  StrCpy $UPGRADE "0"
  ReadRegStr $0 HKCU "Software\ThunderDome" "InstallDir"
  StrCmp $0 "" done
  IfFileExists "$0\${EXE}" 0 done
  StrCpy $INSTDIR $0
  StrCpy $UPGRADE "1"
  done:
FunctionEnd
Function SkipIfUpgrade
  StrCmp $UPGRADE "1" 0 +2
  Abort
FunctionEnd

Section "Install"
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
  Sleep 600
  StrCmp $UPGRADE "1" 0 fresh
  DetailPrint "Updating the installed version"
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  fresh:
  SetOutPath "$INSTDIR"
  File /r "dist\win-unpacked\*"
  File "build\icon.ico"
  File "build\doc.ico"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateDirectory "$SMPROGRAMS\${APPNAME}"
  CreateShortcut "$SMPROGRAMS\${APPNAME}\${APPNAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\icon.ico"
  CreateShortcut "$DESKTOP\${APPNAME}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "Software\ThunderDome" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "${APPNAME}"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "${APPNAME}"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1
  ; .tdome files open in Thunder Dome
  WriteRegStr HKCU "Software\Classes\.tdome" "" "ThunderDome.Project"
  WriteRegStr HKCU "Software\Classes\ThunderDome.Project" "" "Thunder Dome project"
  WriteRegStr HKCU "Software\Classes\ThunderDome.Project\DefaultIcon" "" "$INSTDIR\doc.ico"
  WriteRegStr HKCU "Software\Classes\ThunderDome.Project\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
  nsExec::Exec 'ie4uinit.exe -show'
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
  Delete "$DESKTOP\${APPNAME}.lnk"
  RMDir /r "$SMPROGRAMS\${APPNAME}"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNKEY}"
  DeleteRegKey HKCU "Software\ThunderDome"
  DeleteRegKey HKCU "Software\Classes\ThunderDome.Project"
  DeleteRegKey HKCU "Software\Classes\.tdome"
SectionEnd
