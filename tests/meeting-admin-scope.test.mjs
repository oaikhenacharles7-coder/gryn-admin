import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const operations=readFileSync(new URL('../public/operations.mjs',import.meta.url),'utf8');
const meeting=readFileSync(new URL('../public/meeting.mjs',import.meta.url),'utf8');
test('staff meeting form distinguishes case review and general all-staff invitations',()=>{
 assert.match(operations,/Staff case review/);
 assert.match(operations,/Invite all active staff \(general meeting only\)/);
 assert.match(operations,/allStaff:f\.elements\.allStaff\?\.checked===true/);
 assert.match(operations,/meetingOptions\.allStaff&&\(participants\.length\|\|d\.leadId\)/);
});
test('meeting page closes the embedded call when CRM access disappears and prevents public case links',()=>{
 assert.match(meeting,/if\(!meeting\)\{revokeAccess\(\);/);
 assert.match(meeting,/function revokeAccess\(\)\{\s*conference\?\.dispose\(\);conference=null;/);
 assert.match(meeting,/\$\('#meetLinkPanel'\)\.hidden=meeting\.host!==actor\|\|ended\|\|!!meeting\.leadId/);
});
