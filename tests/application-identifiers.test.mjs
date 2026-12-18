import test from 'node:test';
import assert from 'node:assert/strict';
import {applicationReference,applicationSearchTerms} from '../public/application-identifiers.mjs';
test('display uses only a stored short application reference and does not alter the underlying key',()=>{
 const app={id:'11111111-1111-4111-8111-111111111111',applicationReference:'GII-000001'};
 assert.equal(applicationReference(app),'GII-000001');
 assert.equal(applicationReference({...app,status:'Offer received UC'}),'GII-000001');
 assert.equal(applicationReference({id:'hist26-123-app'}),'Pending reference');
 assert.equal(applicationReference({id:'historic',applicationReference:'GII-1000000'}),'GII-1000000');
 assert.equal(applicationReference({id:'bogus',applicationReference:'GII-1'}),'Pending reference');
 assert.equal(app.id,'11111111-1111-4111-8111-111111111111');
});
test('search accepts existing internal key, numeric reference and university-issued student ID',()=>{
 assert.deepEqual(applicationSearchTerms({id:'hist26-42-app',applicationReference:'GII-000042',universityStudentId:'000123456'}),['hist26-42-app','GII-000042','000123456']);
 assert.deepEqual(applicationSearchTerms({id:'draft-1'}),['draft-1']);
});
