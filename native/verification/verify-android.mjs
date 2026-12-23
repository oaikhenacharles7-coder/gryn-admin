// Read-only package verification. No signing key, install, network or publish action.
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export function inspectAndroid(signature,badging,expected){
 const {version,versionCode,signerSha256}=expected;
 if(!/^\d+\.\d+\.\d+$/.test(version)||!Number.isSafeInteger(versionCode)||versionCode<=0||!/^[a-f0-9]{64}$/i.test(signerSha256))throw Error('Invalid expected release identity');
 if(!/^Number of signers:\s*1\s*$/m.test(signature))throw Error('Expected exactly one production signer');
 if(!/^Verified using v[23](?:\.1)? scheme[^\r\n]*:\s*true\s*$/m.test(signature))throw Error('APK requires a verified modern signature scheme');
 const certs=[...signature.matchAll(/^Signer #\d+ certificate SHA-256 digest:\s*([a-f0-9]{64})\s*$/gmi)];
 if(certs.length!==1||certs[0][1].toLowerCase()!==signerSha256.toLowerCase())throw Error('Android signing certificate does not match the independently approved fingerprint');
 const pkg=badging.match(/^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'/m);
 if(!pkg||pkg[1]!=='com.grynindex.crm'||Number(pkg[2])!==versionCode||pkg[3]!==version)throw Error('Android package ID or version mismatch');
 if(/^application-debuggable\b/m.test(badging))throw Error('Debuggable APK is not a production release');
 return {packageId:pkg[1],version,versionCode,signerSha256:certs[0][1].toLowerCase(),signatureVerified:true,nonDebuggable:true};
}
function run(command,args){
 const p=spawnSync(command,args,{encoding:'utf8',maxBuffer:2*1024*1024,timeout:120000,windowsHide:true});
 if(p.error||p.status!==0)throw Error(path.basename(command)+' verification failed');
 return p.stdout;
}
export function verifyAndroid({apk,version,versionCode,signerSha256,sourceCommit,toolsDir}){
 if(!/^[a-f0-9]{40}$/i.test(sourceCommit))throw Error('Expected exact source commit');
 if(path.basename(apk)!=='GII-CRM-'+version+'.apk')throw Error('Unexpected Android release filename');
 const file=path.resolve(apk);
 const before=createHash('sha256').update(fs.readFileSync(file)).digest('hex');
 const signature=run(path.join(toolsDir,'apksigner'),['verify','--verbose','--print-certs',file]);
 const badging=run(path.join(toolsDir,'aapt'),['dump','badging',file]);
 const facts=inspectAndroid(signature,badging,{version,versionCode,signerSha256});
 const after=createHash('sha256').update(fs.readFileSync(file)).digest('hex');
 if(before!==after)throw Error('APK changed during verification');
 return {schema:1,platform:'android',sourceCommit,filename:path.basename(apk),sha256:after,...facts,checkedAtUtc:new Date().toISOString()};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const [apk,version,code,signerSha256,sourceCommit,output]=process.argv.slice(2);
  if(!apk||!version||!code||!signerSha256||!sourceCommit||!output)throw Error('Usage: verify-android.mjs APK VERSION VERSION_CODE SIGNER_SHA256 SOURCE_COMMIT EVIDENCE_JSON');
  if(!process.env.ANDROID_HOME)throw Error('ANDROID_HOME is required');
  const evidence=verifyAndroid({apk,version,versionCode:Number(code),signerSha256,sourceCommit,toolsDir:path.join(process.env.ANDROID_HOME,'build-tools','35.0.0')});
  fs.writeFileSync(output,JSON.stringify(evidence,null,2)+'\n',{flag:'wx'});
  console.log('Android package signature, version, non-debuggable status and SHA-256 verified. No publication.');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
