import test from 'node:test';
import assert from 'node:assert/strict';
import {executiveDashboard} from '../public/executive-dashboard.mjs';
const lead=(id,createdAt)=>({id,name:id,createdAt,staffId:'owner'});
const leads=[lead('current','2026-11-30T23:00Z'),lead('prior','2026-10-01'),lead('hist26-old','2026-12-01')];
leads[0].caseFollowups = [{dueAt:'2026-12-01',status:'Open'},{dueAt:'2026-12-01',status:'Completed'},{dueAt:'2026-12-05',status:'Open'}];
const app=(id,leadId,submittedAt)=>({id,leadId,submittedAt,school:id,status:'Application submitted'});
const apps=[app('a','prior','2026-12-01'),app('b','current','2026-12-01'),app('c','current','2026-12-02'),app('hist26-d','prior',null)];
const args={state:{staff:[{id:'owner',accessRole:'Owner'}],tasks:[{text:'unfinished',day:'2026-11-30'},{text:'finished',day:'2026-11-30',done:true}]},actor:'owner',metrics:{leads,apps},allowed:['leads','applications','tasks'],period:'month',day:'2026-12-02'};
test('Owner drilldowns count submissions, students and the new lead cohort independently',()=>{
 const html=executiveDashboard(args,Date.parse('2026-12-03'));
 for(const title of ['Applications submitted · 3','Students with submissions · 2','New leads received · 1','recorded submission · 1 / 1','without a submission date · 1','Overdue staff tasks · 1','Overdue student follow-ups · 1'])assert.ok(html.replace(/<[^>]+>/g,'').includes(title),title);
 assert.ok(html.includes('data-act="app" data-id="a"'));
 assert.ok(!html.includes('>finished<'));
});
test('menu and role restrictions protect drilldowns',()=>{
 assert.equal(executiveDashboard({...args,actor:'outsider'}),'');
 assert.doesNotMatch(executiveDashboard({...args,allowed:[]}),/data-act=|unfinished|hist26-d/);
});
