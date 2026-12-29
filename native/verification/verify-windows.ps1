# Verifies an already signed package using an independently approved certificate fingerprint.
# Executes an install only on a disposable GitHub-hosted runner; never signs or publishes.
[CmdletBinding()]
param(
 [Parameter(Mandatory)][string]$InstallerPath,
 [Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version,
 [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$SignerSha256,
 [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{40}$')][string]$SourceCommit,
 [Parameter(Mandatory)][string]$EvidencePath,
 [switch]$InstallOnDisposableRunner
)
$ErrorActionPreference='Stop'
function Confirm-SignedFile([string]$File,[string]$ExpectedVersion) {
 $signature=Get-AuthenticodeSignature -LiteralPath $File
 if($signature.Status -ne 'Valid' -or $signature.SignatureType -ne 'Authenticode' -or -not $signature.SignerCertificate){
  throw 'A valid embedded Authenticode signature is required'
 }
 $fingerprint=$signature.SignerCertificate.GetCertHashString([System.Security.Cryptography.HashAlgorithmName]::SHA256).ToLowerInvariant()
 if($fingerprint -ne $SignerSha256.ToLowerInvariant()){throw 'Windows signing certificate does not match the independently approved fingerprint'}
 $info=[System.Diagnostics.FileVersionInfo]::GetVersionInfo($File)
 $actualVersion="$($info.FileMajorPart).$($info.FileMinorPart).$($info.FileBuildPart)"
 if($actualVersion -ne $ExpectedVersion){throw 'Windows executable version mismatch'}
 return $fingerprint
}
$installer=(Resolve-Path -LiteralPath $InstallerPath).Path
if([IO.Path]::GetFileName($installer) -ne "GII-CRM-Setup-$Version.exe"){throw 'Unexpected Windows release filename'}
$sha=(Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash.ToLowerInvariant()
$fingerprint=Confirm-SignedFile $installer $Version
if(-not $InstallOnDisposableRunner -or $env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted'){
 throw 'Signed installer execution requires an explicit disposable GitHub-hosted runner'
}
$folder=Join-Path $env:LOCALAPPDATA 'Programs\GRYN CRM'
$app=Join-Path $folder 'GRYN.CRM.exe'
$uninstaller=Join-Path $folder 'unins000.exe'
if(Test-Path -LiteralPath $folder){throw 'Disposable runner already contains a CRM install'}
try {
 $p=Start-Process -FilePath $installer -ArgumentList '/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/TASKS=""' -Wait -PassThru
 if($p.ExitCode -ne 0 -or -not (Test-Path -LiteralPath $app)){throw 'Signed installer did not install the application'}
 $null=Confirm-SignedFile $app $Version
 $appSha=(Get-FileHash -LiteralPath $app -Algorithm SHA256).Hash.ToLowerInvariant()
 $p=Start-Process -FilePath $app -ArgumentList '--self-test' -Wait -PassThru
 if($p.ExitCode -ne 0){throw 'Signed installed application self-test failed'}
}finally{
 if(Test-Path -LiteralPath $uninstaller){
  $p=Start-Process -FilePath $uninstaller -ArgumentList '/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART' -Wait -PassThru
  if($p.ExitCode -ne 0){throw 'Disposable signed installer cleanup failed'}
 }
}
if((Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash.ToLowerInvariant() -ne $sha){throw 'Installer changed during verification'}
if(Test-Path -LiteralPath $EvidencePath){throw 'Evidence output already exists'}
[ordered]@{
 schema=1;platform='windows';sourceCommit=$SourceCommit;filename=[IO.Path]::GetFileName($installer)
 version=$Version;sha256=$sha;signerSha256=$fingerprint;signatureVerified=$true
 installedBinaryVerified=$true;installedBinarySha256=$appSha;checkedAtUtc=[DateTime]::UtcNow.ToString('o')
}|ConvertTo-Json|Set-Content -LiteralPath $EvidencePath -Encoding utf8
Write-Host 'Windows installer and installed binary signature, version and SHA-256 verified. No publication.'
