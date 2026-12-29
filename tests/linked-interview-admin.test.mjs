import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../public/'+p,import.meta.url),'utf8');
test('staff application workspace uses scoped invitation, report and orphaned cancellation controls',()=>{
 const s=read('case-workspace.mjs');
 assert.match(s,/if\(apiRoot==='\/api\/gryn'\)/);
 assert.match(s,/!data.canStartInterview\|\|!!data.interviewOpen/);
 assert.match(s,/action:'meetingInterviewCreate'/);
 assert.match(s,/action:'meetingInterviewCancel',id:data.cancelOrphanedInterviewId/);
 assert.match(s,/data.interviewReports/);
});
test('meeting page disposes when authorisation is lost and never joins disallowed interview',()=>{
 const s=read('meeting.mjs');
 assert.match(s,/function revokeAccess\(\)/);
 assert.match(s,/meeting.canJoin===false/);
 assert.match(s,/\[401,403\].includes\(r.status\)\)revokeAccess/);
 assert.match(s,/\|\|!!meeting.leadId/);
});
