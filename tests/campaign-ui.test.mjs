import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCampaign} from '../public/lead-batch.mjs';
test('Excel CSV, quoted commas, phone as text, no executable columns',()=>{
 assert.deepEqual(parseCampaign('\uFEFFFull Name,Phone,Notes\r\n"Example, A",08000000000,"A ""B"""'),[{name:'Example, A',phone:'08000000000',notes:'A "B"'}]);
 for(const csv of ['name,phone,staffId\na,b,c','name,phone\na,b,c','name,email\n"broken,x','name,email,email\na,b,c'])assert.throws(()=>parseCampaign(csv));
});
