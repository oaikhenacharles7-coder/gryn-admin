// Preserve the user's actual inputs when a newer server snapshot arrives while a form is open.
const appFields=['status','manualRank','manualNotes','program','topUpQualification','incompleteDocumentsNote','englishRequired','school','course','country','intake','intakeYear','passportNumber','dependentStatus','applicationNotes','refusalHistory','refusalDetails','refusalDeclaration'];
const visaFields=['status','type','passport','travelDate','appointmentDate','reference','notes','assigneeId'];
const inherited=new Set(['school','course','country','intake','intakeYear','passportNumber','dependentStatus']);
export function caseFormValues(state,kind,id){
 const record=(kind==='visa'?state.visas:state.applications)?.find(x=>x.id===id);if(!record)return null;
 const lead=state.leads?.find(x=>x.id===record.leadId),values={};
 for(const k of (kind==='visa'?visaFields:appFields)){
  const v=kind==='app'&&inherited.has(k)?record[k]||lead?.[k]:record[k];
  values[k]=k==='refusalDeclaration'?(v?'on':undefined):String(v??(k==='englishRequired'?'Not confirmed':''));
 }
 for(const d of record.documents||[])values['existing-'+d.id]=String(d.category||'');
 return values;
}
export function rebaseCaseForm(initialInput,initialRecord,latestRecord,submitted){
 if(!initialRecord||!latestRecord)throw Error('This record is no longer accessible. Reopen it before saving.');
 const result={...submitted};
 for(const k of Object.keys(initialRecord)){
  if(!Object.hasOwn(initialInput,k)&&!Object.hasOwn(submitted,k))continue;
  const old=initialRecord[k],remote=latestRecord[k],original=initialInput[k],local=submitted[k];
  if(old===remote)continue;
  if(local!==original&&local!==remote)throw Error('Another staff member updated '+k+' while this form was open. The saved value has been preserved. Reopen the record before making a different change.');
  if(remote===undefined)delete result[k];else result[k]=remote;
 }
 return result;
}
