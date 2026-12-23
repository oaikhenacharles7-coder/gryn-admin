#ifndef SourceDir
#define SourceDir "out"
#endif
#ifndef OutputDir
#define OutputDir "."
#endif
[Setup]
AppId=GRYN-CRM-Admin-Staff
AppName=GII CRM
AppVersion=1.0.3
VersionInfoVersion=1.0.3.0
VersionInfoProductVersion=1.0.3.0
VersionInfoProductName=GII CRM
AppPublisher=Gryn Index Initiative
DefaultDirName={localappdata}\Programs\GRYN CRM
DefaultGroupName=GII CRM
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#OutputDir}
OutputBaseFilename=GII-CRM-Setup-1.0.3
SetupIconFile=gii.ico
UninstallDisplayIcon={app}\GRYN.CRM.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Tasks]
Name: "startup"; Description: "Start GII CRM when I sign in"; GroupDescription: "Startup:"
Name: "desktop"; Description: "Create a desktop shortcut"
[Icons]
Name: "{group}\GII CRM"; Filename: "{app}\GRYN.CRM.exe"
Name: "{userdesktop}\GII CRM"; Filename: "{app}\GRYN.CRM.exe"; Tasks: desktop
[InstallDelete]
Type: files; Name: "{userdesktop}\GRYN CRM.lnk"
Type: files; Name: "{group}\GRYN CRM.lnk"
[Registry]
Root: HKCU; Subkey: "Software\Classes\giicrm"; ValueType: string; ValueData: "URL:GII CRM link"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\giicrm"; ValueType: string; ValueName: "URL Protocol"; ValueData: ""
Root: HKCU; Subkey: "Software\Classes\giicrm\shell\open\command"; ValueType: string; ValueData: """{app}\GRYN.CRM.exe"" ""%1"""
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "GRYN CRM"; ValueData: """{app}\GRYN.CRM.exe"""; Tasks: startup; Flags: uninsdeletevalue
[Run]
Filename: "{app}\GRYN.CRM.exe"; Description: "Launch GII CRM"; Flags: nowait postinstall skipifsilent

