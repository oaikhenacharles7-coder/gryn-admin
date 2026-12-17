export function caseStatus(kind,current,selected,confirmSubmission){
 const target=kind==='visa'?'Visa Submitted':'Application submitted';
 if(!confirmSubmission)return selected;
 if(selected && selected!==current && selected!==target)
   throw Error('Choose Save changes to keep the selected status, or select '+target+' to confirm submission.');
 return target;
}
export function verifyCaseStatus(saved,kind,id,expected){
 if(!expected)return;
 const row=saved[kind==='visa'?'visas':'applications']?.find(x=>x.id===id);
 if(row?.status!==expected)throw Error('Status change was not confirmed. The CRM returned '+(row?.status||'no matching record')+'. Keep this form open and check the latest status before retrying.');
}
