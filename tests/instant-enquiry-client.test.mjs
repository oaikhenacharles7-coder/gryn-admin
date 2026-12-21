import test from 'node:test';
import assert from 'node:assert/strict';
import {studentInquiryText} from '../public/school-enquiries.mjs';
const now=Date.parse('2026-12-21T12:00Z');
const draft={version:1,mode:'instant',ready:false,provisional:true,subject:'Preliminary study enquiry',body:'Example University — Deposit: Awaiting confirmation',expiresAt:new Date(now+3600000).toISOString()};
test('preliminary email is available while current and not treated as fully verified',()=>{assert.match(studentInquiryText({studentInquiry:draft},now),/Example University — Deposit: Awaiting confirmation/);});
test('expired preliminary and verified email facts are not copied as current',()=>{assert.doesNotMatch(studentInquiryText({studentInquiry:{...draft,expiresAt:new Date(now-1).toISOString()}},now),/Example University/);assert.doesNotMatch(studentInquiryText({studentInquiry:{...draft,provisional:false,ready:true,expiresAt:new Date(now-1).toISOString()}},now),/Example University/);});
