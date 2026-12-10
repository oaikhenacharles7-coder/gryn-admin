import test from 'node:test';
import assert from 'node:assert/strict';
import {admissionsOverview} from '../public/admissions-overview.mjs';
test('undated register stages remain visible with an empty submission period',()=>{
 const apps=['Application submitted','Offer received C','Offer received UC','Enrolled'].map((status,id)=>({id,status,historical:true}));
 const html=admissionsOverview({leads:[],staff:[]},apps,[],new Map(),[],['applications']);
 for(const [stage,count] of [['Submitted',1],['Offers',2],['Enrolments',1]])assert.ok(html.includes('<span>'+stage+'</span><strong>'+count+'</strong>'));
 assert.match(html,/Submitted in selected period · 0/);
 assert.equal(admissionsOverview({},apps,[],new Map(),[],[]),'');
});
