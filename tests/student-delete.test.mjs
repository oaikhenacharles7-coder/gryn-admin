import test from 'node:test';
import assert from 'node:assert/strict';
import {changeStudentRecord} from '../public/student-delete.mjs';

test('retry unrelated version conflict once but stop on changed student',async()=>{
  const state={leads:[{id:'x'}],applications:[]};
  const body={action:'deleteStudent',version:1,leadId:'x'};
  for (const changed of [true,false]){
    let posts=0;
    const request=async (path,options)=>{
      if (!options.method) return Response.json({actor:'owner',version:2,state:changed?
        {...state,applications:[{id:'new',leadId:'x'}]}:state});
      if (++posts===1) return Response.json({},{status:409});
      assert.equal(JSON.parse(options.body).version,2);
      return Response.json({state:{leads:[]}});
    };
    const result=changeStudentRecord(body,state,'owner',request);
    if(changed) await assert.rejects(result,/changed/);
    else await result;
    assert.equal(posts,changed?1:2);
  }
});
