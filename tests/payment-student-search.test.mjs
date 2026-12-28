import test from 'node:test';
import assert from 'node:assert/strict';
import {matchesStudentQuery,paymentApplicationOptions,findPaymentApplications,filterPaymentRecords} from '../public/payment-student-search.mjs';
const leads=[{id:'l1',name:'Odesola Timothy Olamilekan',school:'College Dundee'},{id:'l2',name:'Odesola Samuel'},{id:'l3',name:'Élohor Example'},{id:'l4',name:'Private Student'}];
const apps=[{id:'a1',leadId:'l1',applicationReference:'GII-001',school:'College Dundee',course:'Adult Nursing'},{id:'a2',leadId:'l1',applicationReference:'GII-002',school:'Another University'},{id:'a3',leadId:'l2',applicationReference:'GII-003'},{id:'a4',leadId:'l3',applicationReference:'GII-004'},{id:'a5',leadId:'l4',applicationReference:'GII-005'},{id:'orphan',leadId:'unknown'}];
test('name search is case-insensitive and accepts partial names in any order',()=>{
 assert(matchesStudentQuery('OLAMI tim','Odesola Timothy Olamilekan'));
 assert(matchesStudentQuery('elohor','Élohor Example'));
 assert(!matchesStudentQuery('desola fred','Odesola Timothy Olamilekan'));
});
test('search returns distinct applications with school and reference; inaccessible apps excluded',()=>{
 const options=paymentApplicationOptions(apps,leads,l=>l.id!=='l4');
 assert.equal(options.length,4);
 assert.deepEqual(findPaymentApplications(options,'Timothy').map(x=>x.id).sort(),['a1','a2']);
 assert.deepEqual(findPaymentApplications(options,'GII-002').map(x=>x.id),['a2']);
 assert.deepEqual(findPaymentApplications(options,'Timothy Dundee').map(x=>x.id),['a1']);
 assert.equal(findPaymentApplications(options,'Private').length,0);
 assert.deepEqual(paymentApplicationOptions(apps,leads,()=>true,'l2').map(x=>x.id),['a3']);
});
test('register purpose and student search combine without exposing other staff records',()=>{
 const payments=[{id:'p1',appId:'a1',type:'Tuition deposit',amount:1000},{id:'p2',appId:'a2',type:'Service charges'},{id:'p3',appId:'a3',type:'Tuition deposit'},{id:'p4',appId:'a5',type:'Tuition deposit'}];
 assert.deepEqual(filterPaymentRecords(payments,apps,leads.slice(0,3),'Odesola','Tuition deposit').map(p=>p.id),['p1','p3']);
 assert.deepEqual(filterPaymentRecords(payments,apps,leads.slice(0,3),'Timothy','').map(p=>p.id),['p1','p2']);
 assert.equal(filterPaymentRecords(payments,apps,leads.slice(0,3),'Private','').length,0);
 assert.equal(payments[0].amount,1000);
});
