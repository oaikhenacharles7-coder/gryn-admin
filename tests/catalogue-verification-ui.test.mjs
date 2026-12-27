import test from 'node:test';import assert from 'node:assert/strict';import {verificationQueueModel} from '../public/school-enquiries.mjs';
test('verification queue only shows to configured management roles',()=>{const data={canConfigure:false,catalogueVerification:{drafts:15},verificationQueue:[{name:'test'}]};assert.equal(verificationQueueModel(data),null);assert.equal(verificationQueueModel({canConfigure:true}),null);});
test('shows missing official evidence as pending, never claims publication',()=>{const result=verificationQueueModel({canConfigure:true,catalogueVerification:{drafts:1,officialEvidenceCaptured:1},verificationQueue:[{name:'Course',sourceUrl:'https://example.ac.uk/course',autoVerification:{status:'review-required',checkedAt:'2026-12-21T04:10:00Z',missing:['waec','paymentTerms'],observations:{tuition:[{excerpt:'International tuition £17000',scope:'course',url:'https://example.ac.uk/course'}]}}}]});assert.equal(result.entries[0].status,'Evidence collected · review required');assert.deepEqual(result.entries[0].missing,['WAEC / WASSCE','Instalments']);assert.equal(result.entries[0].observations[0].label,'Tuition');});

test('management sees aggregate retained library freshness, not inquiry contents',()=>{
 const counts={total:3,currentCatalogueReference:1,needsReverification:2};
 assert.deepEqual(verificationQueueModel({canConfigure:true,catalogueVerification:{},retainedLibrary:counts}).retainedLibrary,counts);
 assert.equal(verificationQueueModel({canConfigure:false,catalogueVerification:{},retainedLibrary:counts}),null);
});
