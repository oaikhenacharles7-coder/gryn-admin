#ifndef SourceDir
#define SourceDir "out"
#endif
#ifndef OutputDir
#define OutputDir "."
#endif
[Setup]
AppId=GRYN-CRM-Admin-Staff
AppName=GRYN CRM
AppVersion=1.0.0
AppPublisher=Gryn Index Initiative
DefaultDirName={localappdata}\Programs\GRYN CRM
DefaultGroupName=GRYN CRM
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#OutputDir}
OutputBaseFilename=GRYN-CRM-Setup-1.0.0
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Tasks]
Name: "startup"; Description: "Start GRYN CRM when I sign in"; GroupDescription: "Startup:"
Name: "desktop"; Description: "Create a desktop shortcut"
[Icons]
Name: "{group}\GRYN CRM"; Filename: "{app}\GRYN.CRM.exe"
Name: "{userdesktop}\GRYN CRM"; Filename: "{app}\GRYN.CRM.exe"; Tasks: desktop
[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "GRYN CRM"; ValueData: """{app}\GRYN.CRM.exe"""; Tasks: startup; Flags: uninsdeletevalue
[Run]
Filename: "{app}\GRYN.CRM.exe"; Description: "Launch GRYN CRM"; Flags: nowait postinstall skipifsilent
