// Combine verified platform reports into a proposed, UNPUBLISHED release record.
// This command cannot deploy, publish, change branches or enable notifications.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const hex=(v,n)=>typeof v==='string'&&v.length===n&&/^[0-9a-f]+$/i.test(v);
export function proposedManifest(win,android,expected){
 const {version,versionCode,sourceCommit,windowsSignerSha256,androidSignerSha256}=expected;
 if(!/^\d+\.\d+\.\d+$/.test(version)||!Number.isSafeInteger(versionCode)||versionCode<=0||!hex(sourceCommit,40)||!hex(windowsSignerSha256,64)||!hex(androidSignerSha256,64))throw Error('Expected identity is invalid');
 const records={};
 for(const [platform,report,fingerprint,filename] of [
  ['windows',win,windowsSignerSha256,'GII-CRM-Setup-'+version+'.exe'],
  ['android',android,androidSignerSha256,'GII-CRM-'+version+'.apk'],
 ]){
  if(!report||report.schema!==1||report.platform!==platform||report.version!==version||report.sourceCommit!==sourceCommit||report.filename!==filename||report.signatureVerified!==true||!hex(report.sha256,64)||!hex(report.signerSha256,64)||report.signerSha256.toLowerCase()!==fingerprint.toLowerCase()||!Number.isFinite(Date.parse(report.checkedAtUtc)))throw Error('Incomplete or mismatched '+platform+' verification evidence');
  if(platform==='windows'&&(report.installedBinaryVerified!==true||!hex(report.installedBinarySha256,64)))throw Error('Signed installed Windows binary evidence is required');
  if(platform==='android'&&(report.packageId!=='com.grynindex.crm'||report.versionCode!==versionCode||report.nonDebuggable!==true))throw Error('Android package, version and non-debuggable evidence mismatch');
  records[platform]={version,...(platform==='android'?{versionCode}:{}),published:false,signingVerified:true,sha256:report.sha256.toLowerCase(),downloadUrl:'https://github.com/oaikhenacharles7-coder/gryn-admin/releases/download/v'+version+'/'+filename};
 }
 return records;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const [winFile,androidFile,version,code,sourceCommit,windowsSignerSha256,androidSignerSha256,output]=process.argv.slice(2);
  if(!output)throw Error('Missing required evidence or output arguments');
  const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
  const candidate=proposedManifest(read(winFile),read(androidFile),{version,versionCode:Number(code),sourceCommit,windowsSignerSha256,androidSignerSha256});
  fs.writeFileSync(output,JSON.stringify(candidate,null,2)+'\n',{flag:'wx'});
  console.log('Unpublished manifest proposal created. Physical-device acceptance, remote hash and owner publication approval remain mandatory.');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
