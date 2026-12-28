import test from 'node:test';import assert from 'node:assert/strict';import {configuration,upstream} from '../scripts/build.mjs';
test('development previews cannot write to the production backend by default or by accidental explicit selection',()=>{for(const apiUpstream of [undefined,upstream]){const c=configuration([],{developmentPreview:true,apiUpstream});assert.equal(c.routes[0].status,503);assert(c.routes[0].src.includes('/api/'));}});
test('isolated staging origin retains same-origin write controls and forbids unsafe upstream URLs',()=>{const c=configuration([],{developmentPreview:true,apiUpstream:'https://gryn-crm-staging.example.workers.dev'});assert(!c.routes.some(r=>r.status===503));for(const r of c.routes.filter(x=>x.dest?.includes('/api/')))assert(r.dest.startsWith('https://gryn-crm-staging.example.workers.dev/'));for(const url of ['http://localhost','https://evil.test','https://me:secret@staging.example.workers.dev','https://staging.example.workers.dev/path'])assert.throws(()=>configuration([],{developmentPreview:true,apiUpstream:url}));});
test('V1.1 development builds block API requests even with an explicit alternate Worker and omit upstream rewrites',()=>{
 for(const branchRef of ['development/v1.1','development/v1.1/feature','development/v1.1-fix']){
  for(const apiUpstream of [undefined,upstream,'https://gryn-crm-staging.example.workers.dev']){
   const c=configuration([],{developmentPreview:false,branchRef,apiUpstream});
   assert.equal(c.routes[0].status,503);
   assert(!c.routes.some(r=>r.dest?.includes('/api/')));
  }
 }
 const production=configuration([],{developmentPreview:false,branchRef:'master'});
 assert(production.routes.some(r=>r.dest?.startsWith(upstream+'/api/')));
});
