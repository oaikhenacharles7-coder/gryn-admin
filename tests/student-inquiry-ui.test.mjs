import test from 'node:test';
import assert from 'node:assert/strict';
import {studentInquiryText} from '../public/school-enquiries.mjs';
const now=Date.parse('2026-12-19T12:00Z');
test('student email uses server template rather than raw search passages',()=>{const r={options:[{tuitionFee:'Unverified raw data £999'}],studentInquiry:{version:1,ready:true,expiresAt:'2026-12-20',subject:'Study options',body:'Dear Elohor,\\nTuition fee: £17,000'}};assert.equal(studentInquiryText(r,now),'Subject: Study options\n\n'+r.studentInquiry.body);assert(!studentInquiryText(r,now).includes('£999'));});
test('historic, expired and incomplete responses fail safely',()=>{for(const r of [{options:[{tuitionFee:'£999'}]},{studentInquiry:{version:1,ready:true,expiresAt:'2026-12-18',subject:'Study options',body:'£999'}},{studentInquiry:{version:1,ready:true,subject:'Study options',body:'£999'}}]){const draft=studentInquiryText(r,now);assert.match(draft,/checking the current official institution requirements/);assert(!draft.includes('£999'));}});
test('pending server draft is displayed without upgrading it to a recommendation',()=>{const r={studentInquiry:{version:1,ready:false,expiresAt:null,subject:'Enquiry',body:'Review pending'}};assert.equal(studentInquiryText(r,now),'Subject: Enquiry\n\nReview pending');});
