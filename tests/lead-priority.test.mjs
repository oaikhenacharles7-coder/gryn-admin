import test from 'node:test';
import assert from 'node:assert/strict';
import {leadQueue} from '../public/lead-priority.mjs';

const lead=(id,day,extra={})=>({id,createdAt:'2026-12-'+day+'T10:00:00Z',status:'In review',staffId:'auto',applicationId:'a-'+id,...extra});
const draft=l=>({id:l.applicationId,leadId:l.id,status:'In review'});
test('manual and social leads precede the existing order without widening visibility',()=>{
 const list=[lead('old',10,{attendedAt:'yesterday'}),lead('manual',11),lead('social',12,{source:'Facebook',publicEnquiry:true}),lead('worked',13,{assignedAt:'today'})];
 const before=structuredClone(list);
 const q=leadQueue(list,[...list.map(draft),draft(lead('hidden',15))]);
 assert.deepEqual(q.rows.map(l=>l.id),['social','manual','old','worked']);
 assert.equal(q.count,2);
 assert.deepEqual(list,before);
 list[2].caseFollowups=[{status:'Completed'}];
 list[1].attendedAt='today';
 assert.deepEqual(leadQueue(list,[]),{rows:list,count:0});
});
test('handoffs, imports and progressed cases never surface as new',()=>{
 for(const data of [{historical:true},{archived:true},{assignedAt:'today'},{applicationAssignedBy:'ops'},{status:'Cancelled'},{status:'Rejected'},{attendedAt:'today'},{caseFollowups:[{status:'Pending'}]}]){
  assert.equal(leadQueue([lead('a',15,data)],[]).count,0);
 }
 const l=lead('a',15);
 for(const data of [{proceededAt:'today'},{lastWorkedAt:'today'},{lastFollowUpAt:'today'},{status:'Submitted'}]){
  assert.equal(leadQueue([l],[draft(l),{...draft(l),id:'another',...data}]).count,0);
 }
});
test('ties remain stable and invalid dates fall behind dated arrivals',()=>{
 const list=[lead('no-date',11,{createdAt:null}),lead('one',20),lead('two',20)];
 assert.deepEqual(leadQueue(list,[]).rows.map(l=>l.id),['one','two','no-date']);
});
import {leadPage} from '../public/module-lists.mjs';
test('quick list prioritises across pages, redacts private fields and rejects a stale cursor',()=>{
 const leads=Array.from({length:48},(_,i)=>lead(String(i),10,{attendedAt:'done'}));
 leads.push(lead('social',12,{name:'Social',notes:'private'}));
 const snapshot={leads,applications:[],version:1};
 const first=leadPage(snapshot);
 assert.equal(first.items[0].name,'Social');
 assert.ok(!('notes' in first.items[0]));
 assert.equal(leadPage(snapshot,{after:first.next,version:1}).items.length,9);
 assert.throws(()=>leadPage(snapshot,{after:first.next,version:0}),/changed/);
});
