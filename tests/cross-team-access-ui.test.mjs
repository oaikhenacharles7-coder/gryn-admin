import test from 'node:test';
import assert from 'node:assert/strict';
import {migrate,visibleLead,visibleApplication,visiblePayment,canEdit,metrics} from '../public/enterprise.mjs';
import {paymentApplicationOptions,createPaymentPicker} from '../public/payment-student-search.mjs';
test('designated processor sees every eligible application in payment dropdown and app metrics',()=>{
 const s=migrate();s.workflowPolicy='team-compliance-v2';s.staff.push({id:'education',accessRole:'Relationship Management',crossTeamCaseProcessing:true},{id:'rm',accessRole:'Relationship Management'},{id:'officer',accessRole:'Admission Team',managerId:'rm'});
 const l={id:'outside',name:'Synthetic Student',staffId:'officer',relationshipId:'rm',applicationId:'outside-app'};s.leads.push(l);
 const a={id:'outside-app',leadId:l.id,school:'Synthetic College',status:'Deposit paid',documents:[],proceededAt:'2026-12-01',applicationReference:'GII-000099'};s.applications.push(a);
 assert.equal(visibleLead(s,'education',l),false);
 assert.equal(visibleApplication(s,'education',l,a),true);
 const options=paymentApplicationOptions(s.applications,s.leads,(l,a)=>visiblePayment(s,'education',l,a)&&canEdit(s,'education','payments',l));
 const picker=createPaymentPicker(options);picker.search('Synthetic Student');assert.equal(picker.results.length,1);assert.equal(picker.select(a.id),true);assert.equal(picker.selectedId,a.id);
 const m=metrics(s,'education');assert.ok(m.apps.some(x=>x.id===a.id));assert.ok(!m.leads.some(x=>x.id===l.id));
});
