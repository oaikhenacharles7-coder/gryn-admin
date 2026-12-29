import test from 'node:test';
import assert from 'node:assert/strict';
import {previewKind,previewScale,requestReviewDocument} from '../public/compliance-preview.mjs';
test('PDFs use in-app rendering and supported images and text are handled without embedding arbitrary active media',()=>{
 assert.equal(previewKind('application/pdf;charset=binary'),'pdf');
 assert.equal(previewKind('image/png'),'image');assert.equal(previewKind('image/jpeg'),'image');
 assert.equal(previewKind('text/plain'),'text');
 for(const type of ['text/html','image/svg+xml','application/msword','application/octet-stream'])assert.equal(previewKind(type),'original');
});
test('large, portrait and landscape PDF canvases have safe memory bounds; invalid sizes rejected',()=>{
 for(const [w,h] of [[595,842],[842,595],[30000,50000],[0.01,0.01],[5000,20]]){const scale=previewScale(w,h,1.5);assert(scale>0&&scale<=3);assert(w*h*scale*scale<=3000001);assert(h*scale<=2300.001);}
 assert.throws(()=>previewScale(0,842));assert.throws(()=>previewScale(Infinity,842));
});
test('review document requests are read-only, authenticated, same-origin and uncached',async()=>{
 const blob=await requestReviewDocument('qa-pdf-001',{send:async(url,opts)=>{assert.equal(url,'/api/gryn/files/qa-pdf-001');assert.equal(opts.method,'GET');assert.equal(opts.credentials,'same-origin');assert.equal(opts.cache,'no-store');assert.equal(opts.redirect,'error');return new Response('%PDF-example',{headers:{'Content-Type':'application/pdf'}});}});
 assert.equal(blob.type,'application/pdf');assert.equal(await blob.text(),'%PDF-example');
});
test('unauthorized, missing, empty, oversized and invalid file requests fail closed',async()=>{
 for(const [code,error] of [[401,'Sign in required'],[403,'File not accessible.'],[404,'File unavailable.']])await assert.rejects(requestReviewDocument('qa-pdf-001',{send:async()=>Response.json({error},{status:code})}),new RegExp(error));
 await assert.rejects(requestReviewDocument('qa-pdf-001',{send:async()=>new Response('',{headers:{'Content-Length':String(11*1024*1024)}})}),/preview limit/);
 await assert.rejects(requestReviewDocument('qa-pdf-001',{send:async()=>new Response('')}),/empty/);
 await assert.rejects(requestReviewDocument('../somewhere',{send:()=>{throw Error('Network must not be called')}}),/invalid/);
});
