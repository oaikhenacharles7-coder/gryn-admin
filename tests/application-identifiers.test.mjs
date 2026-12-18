import test from 'node:test';
import assert from 'node:assert/strict';
import {applicationReference,applicationSearchTerms} from '../public/application-identifiers.mjs';
test('each existing or new application has a stable unique human-facing reference without modifying any record',()=>{
 const first={id:'11111111-1111-4111-8111-111111111111'},second={id:'11111111-1111-4111-8111-111111111112'},historical={id:'hist26-123-app'};
 assert.equal(applicationReference(first),'GI-APP-11111111-1111-4111-8111-111111111111');
 assert.notEqual(applicationReference(first),applicationReference(second));
 assert.equal(applicationReference(historical),'GI-APP-hist26-123-app');
 assert.equal(applicationReference({...first,status:'Offer received UC'}),applicationReference(first));
 assert.deepEqual(Object.keys(first),['id']);
});
test('application search uses its own tracking reference and institution-issued student ID, not other applications',()=>{
 assert.deepEqual(applicationSearchTerms({id:'hist26-42-app',universityStudentId:'000123456'}),['hist26-42-app','GI-APP-hist26-42-app','000123456']);
 assert.deepEqual(applicationSearchTerms({id:'draft-1'}),['draft-1','GI-APP-draft-1']);
});
