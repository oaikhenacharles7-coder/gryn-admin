import test from 'node:test';
import assert from 'node:assert/strict';
import {renderSchoolComparison} from '../public/school-search-comparison.mjs';
const now=Date.parse('2027-01-02T00:00Z');
test('review and research are visibly separated in the same comparison',()=>{
 const html=renderSchoolComparison({country:'UK',options:[{schoolName:'A',status:'Reviewed catalogue',expiresAt:'2027-01-03',tuitionFee:'GBP 15000',courseUrl:'https://example.edu/course'},{schoolName:'B',status:'Preliminary',tuitionFee:'Not confirmed'}]},now);
 assert.match(html,/1 current reviewed · 1 research/);assert.match(html,/Research only — confirmation required/);assert.match(html,/GBP 15000/);assert.match(html,/class="smart-compare"/);
});
test('expired reviewed facts are suppressed and no fake price or unsafe URL is linked',()=>{
 const html=renderSchoolComparison({options:[{schoolName:'<img src=x>',status:'Reviewed catalogue',expiresAt:'2027-01-01',tuitionFee:'GBP 999',courseUrl:'javascript:alert(1)'}]},now);
 assert.match(html,/Review expired/);assert(!html.includes('GBP 999'));assert(!html.includes('javascript:'));assert(!html.includes('<img'));
});
test('zero-match results still expose separate source-linked research leads',()=>{
 const html=renderSchoolComparison({options:[],researchLeads:[{schoolName:'C',courseTitle:'Management',sourceUrl:'https://example.edu/course'}]},now);
 assert.match(html,/0 current reviewed/);assert.match(html,/No course match has been confirmed/);assert.match(html,/Additional research leads/);assert.match(html,/href="https:\/\/example.edu\/course"/);
});
