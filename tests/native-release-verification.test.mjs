import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectAndroid} from '../native/verification/verify-android.mjs';
import {proposedManifest} from '../native/verification/evidence.mjs';
import {approvedDownload} from '../public/app-updates.mjs';
const version='1.0.3',versionCode=10003,signerSha256='a'.repeat(64),sourceCommit='b'.repeat(40);
const expected={version,versionCode,signerSha256};
const signature='Verified using v2 scheme (APK Signature Scheme v2): true\nNumber of signers: 1\nSigner #1 certificate SHA-256 digest: '+signerSha256+'\n';
const badging="package: name='com.grynindex.crm' versionCode='10003' versionName='1.0.3' platformBuildVersionName='15'\n";
test('APK verification requires exact package, version, one approved signer and non-debuggable metadata',()=>{
 assert.equal(inspectAndroid(signature,badging,expected).signatureVerified,true);
 for(const [s,b] of [
  [signature.replace('true','false'),badging],
  [signature.replace('signers: 1','signers: 2'),badging],
  [signature.replace(signerSha256,'c'.repeat(64)),badging],
  [signature,badging.replace('10003','10002')],
  [signature,badging.replace('1.0.3','1.0.2')],
  [signature,badging.replace('com.grynindex.crm','com.example.other')],
  [signature,badging+'application-debuggable\n'],
 ])assert.throws(()=>inspectAndroid(s,b,expected));
});
const base={schema:1,sourceCommit,version,sha256:'c'.repeat(64),signerSha256,signatureVerified:true,checkedAtUtc:'2026-12-23T00:00:00Z'};
const win={...base,platform:'windows',filename:'GII-CRM-Setup-1.0.3.exe',installedBinaryVerified:true,installedBinarySha256:'d'.repeat(64)};
const android={...base,platform:'android',filename:'GII-CRM-1.0.3.apk',packageId:'com.grynindex.crm',versionCode,nonDebuggable:true};
const identity={sourceCommit,version,versionCode,windowsSignerSha256:signerSha256,androidSignerSha256:signerSha256};
test('valid signed evidence only produces an unpublished manifest proposal',()=>{
 const m=proposedManifest(win,android,identity);
 for(const p of ['windows','android']){
  assert.equal(m[p].published,false);
  assert.equal(m[p].signingVerified,true);
  assert.equal(approvedDownload(p,m[p]),null);
 }
});
test('mismatched or incomplete evidence fails closed',()=>{
 for(const patch of [{sourceCommit:'e'.repeat(40)},{version:'1.0.2'},{sha256:'x'},{signerSha256:'0'.repeat(64)},{signatureVerified:false},{installedBinaryVerified:false},{installedBinarySha256:''},{filename:'other.exe'},{checkedAtUtc:'bad'}])assert.throws(()=>proposedManifest({...win,...patch},android,identity));
 for(const patch of [{nonDebuggable:false},{packageId:'other'},{versionCode:7},{signatureVerified:false}])assert.throws(()=>proposedManifest(win,{...android,...patch},identity));
});
