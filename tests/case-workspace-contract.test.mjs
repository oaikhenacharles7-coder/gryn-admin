import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Case workspace frontend integration contract',()=>{
 const read=name=>fs.readFileSync(new URL('../public/'+name+'.mjs',import.meta.url),'utf8');
 const portal=read('portal');
 assert(read('admissions-views').includes('Student documents for applications'));
 assert.match(portal,/casePanel\(l\.id,\s*a\.id\)/);
 assert.match(portal,/insertAdjacentHTML\('beforeend',\s*casePanel\(l\.id\)\)/);
 assert.match(portal,/me\(\)\.accessRole\s*!==\s*'Marketing Team'\s*&&\s*\['app',\s*'visa'\]/);
});
