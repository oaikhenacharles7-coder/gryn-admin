import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DOC_CATEGORIES,VISA_DOC_CATEGORIES} from '../public/application-rules.mjs';
import {visaDocumentLabel,visaDocumentOptions,renderVisaDocumentOptions,suggestedVisaCategory,VISA_ADMISSION,VISA_FORM,VISA_HEALTH,VISA_FEE,VISA_EVIDENCE} from '../public/visa-document-categories.mjs';
import {suggestedCategory} from '../public/document-picker.mjs';

test('visa only adds four categories and retains every previous value',()=>{
 const previous=[...DOC_CATEGORIES,'CAS/LOA/LOE/Admission Letter','Bank Statement','NYSC Certificate','Sponsorship Letter','Consent Letter'];
 assert.deepEqual(VISA_DOC_CATEGORIES,[...new Set([...previous,VISA_FORM,VISA_HEALTH,VISA_FEE,VISA_EVIDENCE])]);
 for(const value of [VISA_FORM,VISA_HEALTH,VISA_FEE,VISA_EVIDENCE]) assert(!DOC_CATEGORIES.includes(value));
 assert(!VISA_DOC_CATEGORIES.includes('Payment receipt'));
});
test('destination-specific university evidence labels keep the same stored value',()=>{
 for(const [country,label] of [
 ['United Kingdom','CAS'],['UK','CAS'],['Scotland','CAS'],['Canada','LOA'],['Australia','CoE'],
 ['New Zealand','Offer of Place'],['Ireland','Letter of Acceptance'],['Malta','Enrolment Letter'],
 ['Germany','Admission Letter'],['Sweden','Admission Decision'],['Finland','Admission Letter'],
 ['Netherlands','Enrolment'],['Spain','Admission'],['France','Enrolment']
 ]) {
  assert(visaDocumentLabel(VISA_ADMISSION,country).includes(label),country);
  const options=visaDocumentOptions(country,VISA_ADMISSION);
  assert.equal(options.filter(x=>x.selected).length,1);
  assert.equal(options.find(x=>x.selected).value,VISA_ADMISSION);
  assert.equal(options.find(x=>x.selected).label,visaDocumentLabel(VISA_ADMISSION,country));
 }
 assert.equal(visaDocumentLabel(VISA_ADMISSION,'Unknown country'),VISA_ADMISSION);
 assert.equal(visaDocumentLabel(VISA_ADMISSION,'UK','Visit visa'),VISA_ADMISSION);
 assert.match(visaDocumentLabel(VISA_HEALTH,'Australia'),/OSHC/);
 assert.match(visaDocumentLabel(VISA_HEALTH,'UK'),/IHS/);
 assert.match(visaDocumentLabel(VISA_EVIDENCE,'UK'),/eVisa/);
 assert.match(visaDocumentLabel(VISA_EVIDENCE,'Canada'),/Study permit/);
});
test('unrecognised or empty existing categories are selected unchanged, and escaped',()=>{
 for(const old of ['Old category','CAS','LOA','','<legacy & "value">']){
  const options=visaDocumentOptions('Australia',old);
  assert.deepEqual(options.filter(x=>x.selected).map(x=>x.value),[old]);
  assert.equal(options.filter(x=>x.value===old).length,1);
 }
 const html=renderVisaDocumentOptions('Canada','<legacy & "value">');
 assert(!html.includes('<legacy'));
 assert.match(html,/&lt;legacy &amp; &quot;value&quot;&gt;/);
});
test('visa filename matching recognises new evidence and destination synonyms before passport',()=>{
 for(const [name,category] of [
 ['Visa application form.pdf',VISA_FORM],['Study Permit Application Form.pdf',VISA_FORM],['IMM1294.pdf',VISA_FORM],
 ['IHS payment confirmation.pdf',VISA_HEALTH],['OSHC certificate.pdf',VISA_HEALTH],['Medical Insurance.jpg',VISA_HEALTH],
 ['Proof of visa fee payment.pdf',VISA_FEE],['visa_fee_receipt.pdf',VISA_FEE],
 ['passport visa page.jpg',VISA_EVIDENCE],['Australian visa grant notification.pdf',VISA_EVIDENCE],['UK eVisa.pdf',VISA_EVIDENCE],['visa vignette.pdf',VISA_EVIDENCE],['study permit.pdf',VISA_EVIDENCE],
 ['CAS statement.pdf',VISA_ADMISSION],['Canada LOA.pdf',VISA_ADMISSION],['CoE.pdf',VISA_ADMISSION],
 ['Offer of Place.pdf',VISA_ADMISSION],['School Enrolment Letter.pdf',VISA_ADMISSION],['Admission decision.pdf',VISA_ADMISSION],['Zulassungsbescheid.pdf',VISA_ADMISSION],
 ['bank statement.pdf','Bank Statement'],['Passport.pdf',null],['tuition deposit receipt.pdf',null],['visa refusal letter.pdf',null],['LOE.pdf',null]
 ]) assert.equal(suggestedVisaCategory(name),category,name);
 assert.equal(suggestedCategory('passport visa page.jpg'),'Passport');
 assert.equal(suggestedCategory('Visa application form.pdf'),'Other');
});
test('only visa paths use the destination options, including direct visa and review labels',()=>{
 const picker=fs.readFileSync(new URL('../public/document-picker.mjs',import.meta.url),'utf8');
 const portal=fs.readFileSync(new URL('../public/portal.mjs',import.meta.url),'utf8');
 const view=fs.readFileSync(new URL('../public/visa-views.mjs',import.meta.url),'utf8');
 assert.match(picker,/\['visa','directVisa'\]\.includes\(f\.dataset\.form\)/);
 assert.match(picker,/suggestedVisaCategory\(file\.name\)/);
 assert.match(picker,/renderVisaDocumentOptions\(/);
 assert.match(portal,/visaDocumentLabel\(d\.category,a\.country\|\|l\.country,v\.type\)/);
 assert.match(view,/documentCategories\(v\.documents \|\| \[\], false, true, destination, v\.type\)/);
 assert.match(view,/data-visa-destination/);
});
