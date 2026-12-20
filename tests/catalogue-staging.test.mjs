import test from 'node:test';import assert from 'node:assert/strict';import {parseCatalogueBatch} from '../public/school-enquiries.mjs';
const schools=[{id:'s',name:'University'}],provider={name:'Official sources',authorisationReference:'Owner approved'},p={schoolId:'s',name:'Accounting',level:'Top-Up',country:'United Kingdom',status:'draft'};
const parse=records=>parseCatalogueBatch(JSON.stringify({provider,records}),schools);
test('draft staging maps current directory and sends only import action',()=>{const b=parse([p]);assert.equal(b.action,'catalogueImport');assert.deepEqual(b.records,[p]);});
test('unknown institution, publication, spoofed reviewer and repeated course rejected',()=>{for(const rows of [[{...p,schoolId:'other'}],[{...p,status:'published'}],[{...p,reviewedBy:'owner'}],[p,p],[]])assert.throws(()=>parse(rows));});
test('requires source and rejects a different action',()=>{assert.throws(()=>parseCatalogueBatch(JSON.stringify({records:[p]}),schools));assert.throws(()=>parseCatalogueBatch(JSON.stringify({provider,records:[p],action:'cataloguePublish'}),schools));});
