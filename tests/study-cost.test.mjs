import test from 'node:test';
import assert from 'node:assert/strict';
import {ukIhs,calculateStudyCost,convert,studyCostPage} from '../public/study-cost.mjs';
const fixture={destination:'United Kingdom',base:'GBP',home:'NGN',tuition:15000,scholarship:2000,paid:5000,dependants:0,visaMonths:18,outside:'outside',region:'outside',courseMonths:12,budgetMonths:12,monthlyLiving:1000,flight:800,tests:100,service:200,misc:500,buffer:5,rate:2000,rateDate:'2026-12-17',casBalance:8000};
test('gross tuition, discount and deposit counted exactly once; proof of funds stays separate',()=>{
 const r=calculateStudyCost(fixture);
 assert.equal(r.net,13000);assert.equal(r.tuition,8000);assert.equal(r.lines[1][1],558);assert.equal(r.lines[2][1],1164);
 assert.equal(r.total,23322);assert.equal(r.programme,28322);assert.equal(r.converted,46644000);assert.equal(r.convertedWithBuffer,48976200);
 assert.equal(r.pof.total,18827);
});
test('IHS rounds visa length at six month boundaries, overseas six months or less exempt',()=>{
 for(const [months,n] of [[1,0],[6,0],[7,776],[12,776],[13,1164],[18,1164],[19,1552],[24,1552],[25,1940]])assert.equal(ukIhs(months),n);
 assert.equal(ukIhs(6,{outside:false}),388);
 assert.equal(ukIhs(18,{people:3}),3492);
});
test('dependants included in UK government fees and maintenance, monthly budget entered for everyone',()=>{
 let r=calculateStudyCost({...fixture,region:'london',dependants:2});
 assert.equal(r.lines[1][1],1674);assert.equal(r.lines[2][1],3492);assert.equal(r.pof.studentMaintenance,14130);assert.equal(r.pof.dependentMaintenance,15210);assert.equal(r.lines[3][1],12000);
});
test('other destination requires verified user-entered fees and does not apply UK rules',()=>{
 const input={...fixture,destination:'Canada',base:'CAD',home:'GHS',visaFees:150,health:800,rate:8};
 let r=calculateStudyCost(input);assert.equal(r.base,'CAD');assert.equal(r.lines[1][1],150);assert.equal(r.lines[2][1],800);assert.equal(r.pof,null);assert.throws(()=>calculateStudyCost({...input,visaFees:''}),/Enter visa/);
});
test('no invented conversion, same currency and input validation',()=>{
 let r=calculateStudyCost({...fixture,rate:''});assert.equal(r.converted,null);
 assert.equal(convert(10,0,'GBP','GBP'),10);assert.equal(convert(5,2100,'GBP','NGN'),10500);
 for(const x of [{tuition:-1},{paid:14000},{scholarship:16000},{visaMonths:0},{courseMonths:0},{casBalance:9000},{rate:-1},{rateDate:''},{monthlyLiving:''}])assert.throws(()=>calculateStudyCost({...fixture,...x}));
});
test('UI identifies OANDA and official fee reference and offers copy without sending',()=>{
 let s=studyCostPage();assert.match(s,/data-rate-feedback/);assert.match(s,/gov\.uk\/student-visa\/money/);assert.match(s,/data-copy-estimate/);assert.match(s,/GHS/);assert.doesNotMatch(s,/OANDA_API_KEY/);
});
