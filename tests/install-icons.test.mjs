import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {packageInstallable} from '../scripts/pwa-assets.mjs';

test('the install page and all CRM shells link to generated browser and mobile icons',t=>{
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'gryn-icons-'));
 t.after(()=>fs.rmSync(out,{recursive:true,force:true}));
 const pages=['index','staff','dashboard','install'];
 for(const p of pages)fs.copyFileSync('public/'+p+'.html',path.join(out,p+'.html'));
 packageInstallable(out);
 const read=name=>fs.readFileSync(path.join(out,name));
 const manifest=JSON.parse(read('gryn.webmanifest'));
 for(const icon of manifest.icons){
  const b=read(icon.src);
  assert.equal(b.toString('ascii',1,4),'PNG');
  assert.equal(icon.sizes,b.readUInt32BE(16)+'x'+b.readUInt32BE(20));
 }
 for(const p of pages){
  const html=read(p+'.html').toString();
  for(const rel of ['icon','apple-touch-icon']){
   const src=html.match(new RegExp('<link rel="'+rel+'"[^>]*href="([^"]+)"'))?.[1];
   assert.ok(src&&read(src).length>200,p+' '+rel);
  }
 }
 assert.equal(read('favicon.ico').readUInt16LE(2),1);
});
