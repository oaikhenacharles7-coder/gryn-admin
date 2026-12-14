import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport } from '../public/reports.mjs';

const staff = [{id:'owner',accessRole:'Owner'}, {id:'s',accessRole:'Admission Team'}];
const leads = [{id:'a',source:'Website',staffId:'s',intakeYear:2027,intake:'January'}, {id:'b',referralId:'agency',staffId:'other'}];
const applications = [
  {id:'1',leadId:'a',createdAt:'2026-10-01',status:'Enrolled',handOverStatus:'CAS Issued',reachedStatuses:['Offer received C','Offer received UC','Pre Cas']},
  {id:'2',leadId:'a',intake:'May',status:'Offer received UC'},
  {id:'3',leadId:'a',intake:'June',status:'CAS Issued',historical:true,offerReceivedAt:'2026-11-01'},
  {id:'4',leadId:'b',intakeYear:2027,intake:'September',status:'Application submitted'},
  {id:'5',leadId:'b',intakeYear:2027,status:'Application submitted'},
  {id:'6',leadId:'b',status:'Application submitted'},
  {id:'7',leadId:'a',status:'Enrolled',directVisa:true},
  {id:'8',leadId:'a',status:'Enrolled',testRecord:true},
  {id:'9',leadId:'a',intakeYear:2026,status:'Offer received C'},
];
const deposit = {appId:'1',type:'Tuition deposit',status:'Recorded',amount:20,paidDate:'2026-12-14'};
const state = {staff,leads,applications,payments:[deposit,deposit,{...deposit,appId:'3',status:'Awaiting details'}],
  visas:[{id:'v',appId:'1',status:'Enrolled'},{id:'pending',appId:'3',status:'Visa pending'}],
  audit:[{recordId:'v',action:'Visa status: Visa Received'},{recordId:'1',action:'Application status: Offer received C'}]};
const report = (intake='',actor='owner') => buildReport(state,actor,{type:'intake',intakeYear:'2027',intake});
const totals = r => r.rows.map(row => row.at(-1));

test('annual totals use intake year, report unclassified rows, and preserve role scope', () => {
  const r = report();
  assert.deepEqual(r.rows[0].slice(1),[2,3,1,2,1,1,5]);
  assert.equal(r.missingYear,1);
  assert.equal(r.untyped,1);
  assert.deepEqual(totals(report('','s')),[3,1,2,1,1,2,1,1,1]);
});
test('milestones count each application once and do not invent offers, deposits or visa outcomes', () => {
  assert.deepEqual(totals(report('January')),Array(9).fill(1));
  assert.deepEqual(totals(report('May')),[2,0,1,0,0,1,0,0,0]);
  assert.deepEqual(totals(report('June')),totals(report('May')));
});

test('three intake groups cover eleven months and leave July for annual review', () => {
  const apps = Array.from({length:12}, (_, i) => ({
    id:String(i), leadId:'a', intake:String(i+1).padStart(2,'0'), status:'Offer received C',
  }));
  const r = buildReport({...state, applications:apps},'owner',{type:'intake', intakeYear:'2027'});
  assert.deepEqual(r.choices, ['January','May','September']);
  assert.deepEqual(r.rows[0].slice(1), [0,12,3,3,5,1,12]);
  assert.deepEqual(r.ungrouped.map(record => record.month), ['July']);
});

test('compare sources and reconcile every milestone, including historical cases', () => {
  const data = {...state, leads:[{...leads[0], source:'2026 backlog'}, leads[1]],
    applications: applications.map(a => a.id==='3' ? {...a,applicationNotes:'Sheet referral: Example Agency'} : a)};
  const run = (channel, actor='owner') => buildReport(data,actor,{type:'intake',intakeYear:'2027',channel});
  const combined = run('');
  assert.deepEqual(combined.rows[0].slice(1,4),[3,0,2]);
  assert.deepEqual(run('Agent','s').details[0].map(r=>r.app.id), ['3']);
  for (const [i,row] of combined.rows.entries()) {
    const parts = combined.channels.map(c=>run(c).rows[i].at(-1));
    assert.deepEqual(parts, row.slice(1,4));
    assert.equal(parts.reduce((a,b)=>a+b,0),row.at(-1));
  }
});

test('Management report uses the read-only data and ignores unrelated state', () => {
  const data = {...state,staff:[...staff,{id:'m',accessRole:'Management'}]};
  const cfg = {type:'intake',intakeYear:'2027'};
  assert.equal(buildReport(data,'m',cfg).unavailable,true);
  data.intakeData = {...state, applications:[applications[0]],payments:[],deposits:['1']};
  assert.deepEqual(totals(buildReport(data,'m',cfg)),Array(9).fill(1));
});
