// Display aliases are not new stored categories. This preserves document references,
// approval fingerprints and historical records when an existing visa is opened.
import {VISA_DOC_CATEGORIES} from './application-rules.mjs';
export const VISA_ADMISSION='CAS/LOA/LOE/Admission Letter';
export const VISA_FORM='Visa application form';
export const VISA_HEALTH='IHS / health insurance proof';
export const VISA_FEE='Proof of visa fee payment';
export const VISA_EVIDENCE='Evidence of visa page';
const admission={
 uk:'CAS (Confirmation of Acceptance for Studies)',
 canada:'LOA (Letter of Acceptance)',
 australia:'CoE (Confirmation of Enrolment)',
 nz:'Offer of Place',
 ireland:'Letter of Acceptance',
 malta:'School Enrolment Letter',
 germany:'Admission Letter (Zulassungsbescheid)',
 sweden:'Admission Decision / Letter of Admission',
 finland:'Admission Letter / Proof of Admission',
 netherlands:'Admission Letter / Proof of Enrolment',
 spain:'Admission / enrolment confirmation',
 france:'Admission / Enrolment Certificate'
};
const aliases={
 'united kingdom':'uk','uk':'uk','u k':'uk','great britain':'uk','gb':'uk','england':'uk','scotland':'uk','wales':'uk','northern ireland':'uk',
 'canada':'canada','australia':'australia','new zealand':'nz','nz':'nz','ireland':'ireland','republic of ireland':'ireland',
 'malta':'malta','germany':'germany','sweden':'sweden','finland':'finland','netherlands':'netherlands','the netherlands':'netherlands','holland':'netherlands','spain':'spain','france':'france'
};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function destinationKey(country){const k=String(country??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();return Object.hasOwn(aliases,k)?aliases[k]:'';}
export function visaDocumentLabel(category,country='',visaType='Study visa'){
 const key=destinationKey(country),study=!visaType||visaType==='Study visa';
 if(category===VISA_ADMISSION && study && admission[key])return admission[key];
 if(category===VISA_FORM&&key==='canada'&&study)return 'Study permit / visa application form';
 if(category===VISA_HEALTH){
  if(key==='australia'&&study)return 'OSHC (Overseas Student Health Cover) proof';
  if(key==='uk')return 'IHS / health insurance proof';
  if(key==='ireland')return 'Private medical insurance proof';
  if(key)return 'Health / medical insurance proof';
 }
 if(category===VISA_FEE&&key==='canada'&&study)return 'Proof of study permit / visa fee payment';
 if(category===VISA_EVIDENCE){
  if(key==='uk')return 'Visa page / vignette / eVisa evidence';
  if(key==='australia')return 'Visa grant notification / visa evidence';
  if(key==='canada')return 'Study permit / visa page evidence';
  if(key==='nz')return 'eVisa / visa grant evidence';
  if(['sweden','finland','netherlands'].includes(key)&&study)return 'Residence permit / visa page evidence';
  return 'Evidence of visa page / visa grant';
 }
 return category||'Unclassified';
}
export function visaDocumentOptions(country='',selected='Other',visaType='Study visa',categories=VISA_DOC_CATEGORIES){
 // Put visa-specific choices first, without changing their stored values or the
 // default selected value. Keep every legacy value, including empty categories.
 const all=[VISA_ADMISSION,VISA_FORM,VISA_HEALTH,VISA_FEE,VISA_EVIDENCE,...categories].filter(v=>categories.includes(v));
 const values=[...new Set(all)];
 const current=String(selected??'');
 if(!values.includes(current))values.push(current);
 return values.map(value=>({value,label:visaDocumentLabel(value,country,visaType),selected:value===current}));
}
export function renderVisaDocumentOptions(country,selected,visaType,categories){
 return visaDocumentOptions(country,selected,visaType,categories).map(o=>'<option value="'+esc(o.value)+'"'+(o.selected?' selected':'')+'>'+esc(o.label)+'</option>').join('');
}
// Filename suggestions are confined to visa forms. Never interpret ambiguous
// "LOE" (which can mean a letter of explanation) or generic payment receipts.
export function suggestedVisaCategory(name){
 const n=String(name??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 if(/\b(?:visa|study permit|residence permit)\s+(?:application(?:\s+form)?|form)(?:\s|$)|\bimm\s?1294\b/.test(n)&&!/\b(?:fee|payment|receipt)\b/.test(n))return VISA_FORM;
 if(/\b(?:ihs|oshc)\b|\bimmigration health surcharge\b|\b(?:health|medical) insurance\b|\boverseas student health cover\b/.test(n))return VISA_HEALTH;
 if(/\b(?:visa|study permit|residence permit)\b.*\b(?:fee|payment)\b|\b(?:fee|payment)\b.*\b(?:visa|study permit|residence permit)\b/.test(n))return VISA_FEE;
 if(!/\b(?:refus(?:al|ed)|reject(?:ed|ion)|denial|denied|application|form)\b/.test(n)&&/\b(?:evisa|e visa|vignette|visa page|visa grant|visa approval|visa sticker|visa issued|study permit|residence permit card)\b/.test(n))return VISA_EVIDENCE;
 if(/\b(?:cas|loa|coe|zulassungsbescheid)\b|\b(?:confirmation of (?:acceptance for studies|enrolment|enrollment)|letter of (?:acceptance|admission|enrolment|enrollment)|(?:admission|enrolment|enrollment) (?:letter|certificate|decision|confirmation)|offer of place)\b/.test(n))return VISA_ADMISSION;
 if(/\bbank statement\b/.test(n))return 'Bank Statement';
 if(/\bnysc\b/.test(n))return 'NYSC Certificate';
 if(/\bsponsor(?:ship)? letter\b/.test(n))return 'Sponsorship Letter';
 if(/\bconsent letter\b/.test(n))return 'Consent Letter';
 return null;
}
