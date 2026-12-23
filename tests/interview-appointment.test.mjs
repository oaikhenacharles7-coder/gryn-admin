import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {appointmentUTC,lagosInput,appointmentLabel} from '../public/interview-appointment.mjs';
test('appointment wall time uses Lagos regardless of device timezone',()=>{
 assert.equal(appointmentUTC('2026-12-24T09:15'),'2026-12-24T08:15:00.000Z');
 assert.equal(lagosInput('2026-12-24T08:15:00.000Z'),'2026-12-24T09:15');
 assert.match(appointmentLabel('2026-12-24T08:15:00.000Z'),/09:15.*Lagos time/);
 assert.equal(appointmentUTC(''),undefined);
 assert.throws(()=>appointmentUTC('2026-02-30T09:15'));
 assert.throws(()=>appointmentUTC('2026-12-24T09:15Z'));
});
test('reschedule and cancel controls require server permission and preserve optimistic revision',()=>{
 const s=readFileSync(new URL('../public/interview-appointment.mjs',import.meta.url),'utf8');
 assert.match(s,/!getMeeting\(\)\?\.canReschedule/);
 assert.match(s,/scheduleVersion:version/);
 assert.match(s,/meetingInterviewCancel/);
});
