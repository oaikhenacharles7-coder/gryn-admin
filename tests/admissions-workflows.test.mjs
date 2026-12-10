import test from 'node:test';
import assert from 'node:assert/strict';
import {metrics,pages} from '../public/enterprise.mjs';
import {buildReport} from '../public/reports.mjs';
import {studentProfile} from '../public/student-360.mjs';
const leads=[{id:'hist26-l',name:'Archived'},{id:'current',name:'Current',staffId:'staff',country:'Canada',school:'A',referralId:'agent',createdAt:'2026-12-01'}];
const applications=leads.map(l=>({id:'app-'+l.id,leadId:l.id,status:'In review',proceededAt:l.createdAt||'2025-01-01',createdAt:'2026-12-01'}));
const s={workflowPolicy:'team-compliance-v2',staff:[{id:'owner',accessRole:'Owner'},{id:'staff',accessRole:'Admission Team'}],leads,applications,visas:[],payments:[],audit:[],issues:[],referrals:[]};
test('historic cases stay searchable without contributing to live counters',()=>{
 const m=metrics(s,'owner');assert.equal(m.apps.length,2);assert.equal(m.pending,1);assert.equal(m.unworked,1);assert.equal(m.unattended,1);
});
test('delegating All Users adds only explicitly granted menus',()=>{
 assert(!pages(s,'staff').includes('users'));const v=structuredClone(s);v.staff[1].grantedMenus=['users'];assert(pages(v,'staff').includes('users'));assert(!pages(v,'staff').includes('admin'));v.staff[1].disabledMenus=['users'];assert(!pages(v,'staff').includes('users'));
});
test('reports respect school, destination, agent and year selections',()=>{
 const cfg={type:'applications',year:'2026',school:'A',country:'Canada',agent:'agent'};assert.equal(buildReport(s,'owner',cfg).rows.length,1);assert.equal(buildReport(s,'owner',{...cfg,year:'2024'}).rows.length,0);
});
test('Student 360 links the case to its payment and credibility workflows',()=>{
 const html=studentProfile(s,'current',pages(s,'owner'));assert.match(html,/data-act="newPayment" data-id="current"/);assert.match(html,/data-act="credibility" data-id="app-current"/);
});
