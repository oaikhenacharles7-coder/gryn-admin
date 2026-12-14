// Local-only release rehearsal. Every browser request is intercepted by the fixture.
import {spawnSync} from 'node:child_process';
import {readdirSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const admin=fileURLToPath(new URL('../',import.meta.url));
const api=resolve(process.env.GRYN_BACKEND_DIR||'../gryn-crm-backend');
const env={...process.env,GRYN_BACKEND_DIR:api,
  GRYN_TEST_ADMIN_DECODER:resolve(admin,'public/sync-view.mjs')};
assert.ok(env.CHROMIUM_EXECUTABLE,'Provide CHROMIUM_EXECUTABLE for browser tests');
function run(cwd,args,options=env){
  const child=spawnSync(process.execPath,args,{cwd,env:options,stdio:'inherit',timeout:180000});
  if(child.error)throw child.error;
  assert.equal(child.status,0,'Failed '+args[0]+' in '+cwd);
}
for(const cwd of [api,admin]){
  const tests=readdirSync(resolve(cwd,'tests')).filter(n=>n.endsWith('.test.mjs')).sort();
  assert.ok(tests.length);
  run(cwd,['--test',...tests.map(t=>'tests/'+t)]);
}
run(api,['scripts/benchmark-workflow.mjs']);
for(const enabled of [true,false]){
  console.log(enabled?'Enabled with network interruptions':'Rollback with switches disabled');
  const options={...env,VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'development/phase-5-readiness',
    GRYN_API_UPSTREAM:'',GRYN_TEST_LEGACY:String(!enabled),GRYN_TEST_FAULTS:String(enabled)};
  for(const key of ['GRYN_WORKFLOW_AUTOMATION','GRYN_SECURITY_V2','GRYN_STAFF_MODULES','GRYN_COMPACT_SAVES'])
    options[key]=String(enabled);
  run(admin,['scripts/build.mjs'],options);
  const config=JSON.parse(readFileSync(resolve(admin,'.vercel/output/config.json'),'utf8'));
  assert.equal(config.routes[0].src,'^/api/gryn/(.*)$');
  assert.equal(config.routes[0].status,503,'Development preview must block an unconfigured API');
  run(admin,['scripts/test-phase-three.mjs'],options);
}
console.log('Local rehearsal passed. Hosting and live services were not tested.');
