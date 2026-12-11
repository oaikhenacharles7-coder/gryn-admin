import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('Case workspace frontend integration contract',()=>{const source=fs.readFileSync(new URL('../public/portal.mjs',import.meta.url),'utf8');
assert(source.includes("Student documents for applications"));
assert(source.includes("casePanel(l.id,a.id)"));
assert(source.includes("insertAdjacentHTML('beforeend',casePanel(l.id))"));
assert(source.includes("me().accessRole!=='Marketing Team'&&['app','visa']"));
});
