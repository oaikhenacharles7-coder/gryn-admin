import test from 'node:test';
import assert from 'node:assert/strict';
import {platformList,routeOptions} from '../public/submission-controls.mjs';
test('direct catalogue and configured links appear independently of the current school',()=>{
 const s={schools:[{name:'THE UNIVERSITY OF LEICESTER',direct:true},{name:'Robert Gordon University',direct:true},{name:'Archived College',direct:true,directoryArchived:true},{name:'Partner-only College',direct:false}],submissionRoutes:[{id:'l',name:'Leicester portal',school:'University of Leicester',kind:'Direct school',url:'https://example.test/apply'},{id:'p',kind:'Partner platform',name:'Partner',url:'https://partner.test'}]};
 const rows=platformList(s);
 assert.deepEqual(rows.map(r=>r.name),['Robert Gordon University','Leicester portal','Partner']);
 assert.match(routeOptions(s),/Robert Gordon University · Link needed/);assert.match(routeOptions(s),/University of Leicester · Leicester portal/);
});
